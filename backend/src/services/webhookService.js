
const crypto = require("crypto");

const WebhookEvent = require("../models/WebhookEvent");
const Order = require("../models/Order");
const AppError = require("../utils/AppError");
const paymentService = require("./paymentService");
const { getPaymentProvider } = require("../patterns/payment");

const LOCK_TIMEOUT_MS = 2 * 60 * 1000;
const BASE_RETRY_MS = 15 * 1000;
const MAX_RETRY_MS = 15 * 60 * 1000;

// Exponential backoff, capped at 15 minutes.
function getRetryDelay(attempts) {
  const exponent = Math.min(Math.max(attempts - 1, 0), 10);

  return Math.min(
    BASE_RETRY_MS * (2 ** exponent),
    MAX_RETRY_MS
  );
}

// Store the event before acknowledging the webhook.
async function storeEvent(event, providerName) {
  try {
    const doc = await WebhookEvent.create({
      eventId: event.eventId,
      provider: providerName,
      type: event.type,
      sessionId: event.sessionId || null,
      payload: event.raw,
    });

    return { doc, duplicate: false };
  } catch (err) {
    if (err.code === 11000) {
      const doc = await WebhookEvent.findOne({
        eventId: event.eventId,
      });

      if (!doc) throw err;

      return { doc, duplicate: true };
    }

    throw err;
  }
}

// Verify payment directly with the payment gateway.
async function applyEvent(event, provider) {
  if (event.type !== "payment.paid" || !event.sessionId) {
    return {
      processed: true,
      note: "Ignored event type",
    };
  }

  const order = await Order.findOne({
    paymentSessionId: event.sessionId,
  });

  if (!order) {
    console.error(
      `[webhook] No order matches payment session ${event.sessionId}`
    );

    return {
      processed: true,
      note: "No order matches this payment session",
    };
  }

  const verified = await provider.retrieveSession(
    event.sessionId
  );

  if (verified.status !== "paid") {
    return {
      processed: false,
      note: "Gateway does not report this session as paid",
    };
  }

  const updated = await paymentService.markPaid(
    order,
    verified,
    "webhook",
    `Payment confirmed by webhook ${event.eventId}`
  );

  const suffix = updated.amountMismatch
    ? " (amount mismatch, not paid)"
    : "";

  return {
    processed: true,
    note: `Order is ${updated.status}${suffix}`,
  };
}

// Receive and authenticate the incoming webhook.
async function handle(rawBody, signatureHeader, timestampHeader) {
  const provider = getPaymentProvider();

  const validSignature =
    Buffer.isBuffer(rawBody) &&
    (
      provider.name === "maya"
        ? provider.verifyWebhook(
            rawBody,
            signatureHeader,
            timestampHeader
          )
        : provider.verifyWebhook(
            rawBody,
            signatureHeader
          )
    );

  if (!validSignature) {
    console.warn("[webhook] Rejected: invalid or missing signature");

    throw new AppError(
      401,
      "INVALID_SIGNATURE",
      "Webhook signature is invalid"
    );
  }

  const event = provider.parseWebhookEvent(rawBody);

  const { doc, duplicate } = await storeEvent(
    event,
    provider.name
  );

  if (duplicate) {
    return {
      received: true,
      duplicate: true,
    };
  }

  // Maya events are stored and processed asynchronously.
  if (provider.name === "maya") {
    if (event.type !== "payment.paid" || !event.sessionId) {
      doc.processed = true;
      doc.processedAt = new Date();
      doc.note = "Ignored event type";

      await doc.save();

      return {
        received: true,
        duplicate: false,
      };
    }

    return {
      received: true,
      duplicate: false,
      queued: true,
    };
  }

  // Preserve synchronous PayMongo and Mock processing.
  const result = await applyEvent(event, provider);

  doc.processed = result.processed;
  doc.processedAt = result.processed ? new Date() : null;
  doc.note = result.note;

  await doc.save();

  return {
    received: true,
    duplicate: false,
  };
}

// Claim one Maya event atomically.
// MongoDB's atomic findOneAndUpdate prevents two workers
// from claiming the same available event simultaneously.
async function claimNextQueuedEvent(now = new Date()) {
  const staleLockBefore = new Date(
    now.getTime() - LOCK_TIMEOUT_MS
  );

  const lockToken = crypto.randomUUID();

  return WebhookEvent.findOneAndUpdate(
    {
      provider: "maya",
      processed: false,

      $and: [
        {
          $or: [
            { nextAttemptAt: { $lte: now } },
            { nextAttemptAt: null },
          ],
        },
        {
          $or: [
            { lockedAt: null },
            { lockedAt: { $lte: staleLockBefore } },
          ],
        },
      ],
    },
    {
      $set: {
        lockedAt: now,
        lockToken,
      },
      $inc: {
        attempts: 1,
      },
    },
    {
     returnDocument: "after",
      sort: {
        createdAt: 1,
      },
    }
  );
}

// Process a queued Maya event.
async function processQueuedEvent(doc) {
  if (!doc || doc.provider !== "maya") {
    throw new AppError(
      400,
      "INVALID_QUEUED_WEBHOOK",
      "The queued webhook is not a Maya event"
    );
  }

  const provider = getPaymentProvider();

  if (provider.name !== "maya") {
    throw new AppError(
      409,
      "WEBHOOK_PROVIDER_MISMATCH",
      "The active payment provider does not match the queued event"
    );
  }

  const event = {
    eventId: doc.eventId,
    type: doc.type,
    sessionId: doc.sessionId,
    raw: doc.payload,
  };

  return applyEvent(event, provider);
}

// Release the lock and schedule another attempt.
async function scheduleRetry(doc, errorMessage) {
  const nextAttemptAt = new Date(
    Date.now() + getRetryDelay(doc.attempts || 1)
  );

  const message = String(errorMessage || "Webhook processing failed")
    .slice(0, 1000);

  const result = await WebhookEvent.updateOne(
    {
      _id: doc._id,
      lockToken: doc.lockToken,
    },
    {
      $set: {
        lockedAt: null,
        lockToken: null,
        nextAttemptAt,
        lastError: message,
        note: "Processing failed; retry scheduled",
      },
    }
  );

  return {
    retryScheduled: result.matchedCount > 0,
    nextAttemptAt,
  };
}

// Process exactly one available queued event.
// The worker calls this repeatedly.
async function processNextQueuedEvent() {
  const doc = await claimNextQueuedEvent();

  if (!doc) {
    return {
      claimed: false,
    };
  }

  try {
    const result = await processQueuedEvent(doc);

    if (!result.processed) {
      const retry = await scheduleRetry(
        doc,
        result.note
      );

      return {
        claimed: true,
        processed: false,
        ...retry,
      };
    }

    const update = await WebhookEvent.updateOne(
      {
        _id: doc._id,
        lockToken: doc.lockToken,
      },
      {
        $set: {
          processed: true,
          processedAt: new Date(),
          note: result.note,
          lastError: "",
          lockedAt: null,
          lockToken: null,
        },
      }
    );

    return {
      claimed: true,
      processed: true,
      lockLost: update.matchedCount === 0,
      note: result.note,
    };
  } catch (err) {
    console.error(
      `[webhook-worker] Event ${doc.eventId} failed:`,
      err.message
    );

    const retry = await scheduleRetry(
      doc,
      err.message
    );

    return {
      claimed: true,
      processed: false,
      ...retry,
      error: err.message,
    };
  }
}

module.exports = {
  handle,
  applyEvent,
  processQueuedEvent,
  claimNextQueuedEvent,
  processNextQueuedEvent,
};
