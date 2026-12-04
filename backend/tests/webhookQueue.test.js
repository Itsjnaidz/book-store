
jest.mock("../src/models/WebhookEvent", () => ({
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
}));

jest.mock("../src/models/Order", () => ({
  findOne: jest.fn(),
}));

jest.mock("../src/services/paymentService", () => ({
  markPaid: jest.fn(),
}));

jest.mock("../src/patterns/payment", () => ({
  getPaymentProvider: jest.fn(),
}));

const WebhookEvent = require("../src/models/WebhookEvent");
const Order = require("../src/models/Order");
const paymentService = require("../src/services/paymentService");
const { getPaymentProvider } = require("../src/patterns/payment");

const {
  claimNextQueuedEvent,
  processNextQueuedEvent,
} = require("../src/services/webhookService");

describe("Maya Webhook Queue", () => {
  const doc = {
    _id: "event-001",
    eventId: "maya:payment-001:PAYMENT_SUCCESS",
    provider: "maya",
    type: "payment.paid",
    sessionId: "payment-001",
    payload: {
      id: "payment-001",
      paymentStatus: "PAYMENT_SUCCESS",
    },
    attempts: 1,
    lockToken: "test-lock-token",
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("atomically claims the next available Maya event", async () => {
    WebhookEvent.findOneAndUpdate.mockResolvedValue(doc);

    const result = await claimNextQueuedEvent();

    expect(result).toBe(doc);

    const [filter, update, options] =
      WebhookEvent.findOneAndUpdate.mock.calls[0];

    expect(filter.provider).toBe("maya");
    expect(filter.processed).toBe(false);
    expect(filter.$and).toHaveLength(2);

    expect(update.$inc.attempts).toBe(1);
    expect(update.$set.lockedAt).toBeInstanceOf(Date);
    expect(typeof update.$set.lockToken).toBe("string");

    expect(options.returnDocument).toBe("after");
    expect(options.sort.createdAt).toBe(1);
  });

  it("returns no event when the queue is empty", async () => {
    WebhookEvent.findOneAndUpdate.mockResolvedValue(null);

    const result = await processNextQueuedEvent();

    expect(result).toEqual({
      claimed: false,
    });

    expect(WebhookEvent.updateOne).not.toHaveBeenCalled();
  });

  it("marks a successfully verified payment event as processed", async () => {
    WebhookEvent.findOneAndUpdate.mockResolvedValue(doc);

    const provider = {
      name: "maya",
      retrieveSession: jest.fn().mockResolvedValue({
        sessionId: "payment-001",
        status: "paid",
        amount: 50000,
        currency: "PHP",
      }),
    };

    getPaymentProvider.mockReturnValue(provider);

    const order = {
      _id: "order-001",
      status: "pending_payment",
      total: 50000,
    };

    Order.findOne.mockResolvedValue(order);

    paymentService.markPaid.mockResolvedValue({
      status: "paid",
      amountMismatch: false,
    });

    WebhookEvent.updateOne.mockResolvedValue({
      matchedCount: 1,
      modifiedCount: 1,
    });

    const result = await processNextQueuedEvent();

    expect(provider.retrieveSession).toHaveBeenCalledWith(
      "payment-001"
    );

    expect(paymentService.markPaid).toHaveBeenCalled();

    expect(WebhookEvent.updateOne).toHaveBeenCalledWith(
      {
        _id: doc._id,
        lockToken: doc.lockToken,
      },
      expect.objectContaining({
        $set: expect.objectContaining({
          processed: true,
          note: "Order is paid",
          lockToken: null,
          lockedAt: null,
        }),
      })
    );

    expect(result.claimed).toBe(true);
    expect(result.processed).toBe(true);
    expect(result.lockLost).toBe(false);
  });

  it("schedules retry when the gateway still reports unpaid", async () => {
    WebhookEvent.findOneAndUpdate.mockResolvedValue(doc);

    getPaymentProvider.mockReturnValue({
      name: "maya",
      retrieveSession: jest.fn().mockResolvedValue({
        sessionId: "payment-001",
        status: "unpaid",
        amount: null,
        currency: null,
      }),
    });

    Order.findOne.mockResolvedValue({
      _id: "order-001",
      status: "pending_payment",
    });

    WebhookEvent.updateOne.mockResolvedValue({
      matchedCount: 1,
      modifiedCount: 1,
    });

    const result = await processNextQueuedEvent();

    expect(result.claimed).toBe(true);
    expect(result.processed).toBe(false);
    expect(result.retryScheduled).toBe(true);

    const update = WebhookEvent.updateOne.mock.calls[0][1];

    expect(update.$set.lockedAt).toBeNull();
    expect(update.$set.lockToken).toBeNull();
    expect(update.$set.nextAttemptAt).toBeInstanceOf(Date);
  });

  it("schedules retry when the gateway request fails", async () => {
    WebhookEvent.findOneAndUpdate.mockResolvedValue(doc);

    getPaymentProvider.mockReturnValue({
      name: "maya",
      retrieveSession: jest.fn().mockRejectedValue(
        new Error("Maya gateway unavailable")
      ),
    });

    Order.findOne.mockResolvedValue({
      _id: "order-001",
      status: "pending_payment",
    });

    WebhookEvent.updateOne.mockResolvedValue({
      matchedCount: 1,
      modifiedCount: 1,
    });

    const result = await processNextQueuedEvent();

    expect(result.claimed).toBe(true);
    expect(result.processed).toBe(false);
    expect(result.retryScheduled).toBe(true);
    expect(result.error).toBe("Maya gateway unavailable");

    const update = WebhookEvent.updateOne.mock.calls[0][1];

    expect(update.$set.lastError).toBe(
      "Maya gateway unavailable"
    );

    expect(update.$set.lockToken).toBeNull();
  });

  it("does not overwrite an event when its lock has been reclaimed", async () => {
    WebhookEvent.findOneAndUpdate.mockResolvedValue(doc);

    getPaymentProvider.mockReturnValue({
      name: "maya",
      retrieveSession: jest.fn().mockResolvedValue({
        status: "paid",
        amount: 50000,
        currency: "PHP",
      }),
    });

    Order.findOne.mockResolvedValue({
      _id: "order-001",
      status: "pending_payment",
    });

    paymentService.markPaid.mockResolvedValue({
      status: "paid",
      amountMismatch: false,
    });

    WebhookEvent.updateOne.mockResolvedValue({
      matchedCount: 0,
      modifiedCount: 0,
    });

    const result = await processNextQueuedEvent();

    expect(result.processed).toBe(true);
    expect(result.lockLost).toBe(true);
  });
});
