const WebhookEvent = require("../models/WebhookEvent");
const Order = require("../models/Order");
const AppError = require("../utils/AppError");
const paymentService = require("./paymentService");
const { getPaymentProvider } = require("../patterns/payment");

// The unique eventId index is the real duplicate guard
async function storeEvent(event) {
  try {
    const doc = await WebhookEvent.create({
      eventId: event.eventId,
      type: event.type,
      payload: event.raw,
    });
    return { doc, duplicate: false };
  } catch (err) {
    if (err.code === 11000) {
      const doc = await WebhookEvent.findOne({ eventId: event.eventId });
      return { doc, duplicate: true };
    }
    throw err;
  }
}

// Returns { processed, note }. Throws only for gateway trouble (so the gateway retries).
async function applyEvent(event) {
  if (event.type !== "payment.paid" || !event.sessionId) {
    return { processed: true, note: "Ignored event type" };
  }

  const order = await Order.findOne({ paymentSessionId: event.sessionId });
  if (!order) {
    console.error(`[webhook] No order matches payment session ${event.sessionId}`);
    return { processed: true, note: "No order matches this payment session" };
  }

  // Never trust the webhook body alone: ask the gateway for the real status and amount
  const verified = await getPaymentProvider().retrieveSession(event.sessionId);
  if (verified.status !== "paid") {
    return { processed: false, note: "Gateway does not report this session as paid" };
  }

  const updated = await paymentService.markPaid(
    order,
    verified,
    "webhook",
    `Payment confirmed by webhook ${event.eventId}`
  );
  const suffix = updated.amountMismatch ? " (amount mismatch, not paid)" : "";
  return { processed: true, note: `Order is ${updated.status}${suffix}` };
}

async function handle(rawBody, signatureHeader) {
  const provider = getPaymentProvider();

  if (!Buffer.isBuffer(rawBody) || !provider.verifyWebhook(rawBody, signatureHeader)) {
    console.warn("[webhook] Rejected: invalid or missing signature");
    throw new AppError(401, "INVALID_SIGNATURE", "Webhook signature is invalid");
  }

  const event = provider.parseWebhookEvent(rawBody);
  const { doc, duplicate } = await storeEvent(event);

  // Already handled: acknowledge and do nothing
  if (doc.processed) return { received: true, duplicate: true };

  const result = await applyEvent(event);
  doc.processed = result.processed;
  doc.note = result.note;
  await doc.save();

  return { received: true, duplicate };
}

module.exports = { handle };