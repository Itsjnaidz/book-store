
jest.mock("../src/models/WebhookEvent", () => ({
  create: jest.fn(),
  findOne: jest.fn(),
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

const webhookService = require("../src/services/webhookService");

describe("Shared Webhook Service", () => {
  const rawBody = Buffer.from('{"id":"maya-payment-001"}');
  const signature = "nonce=test-nonce,v1=test-signature";
  const timestamp = String(Date.now());

  const paidEvent = {
    eventId: "maya:maya-payment-001:PAYMENT_SUCCESS",
    type: "payment.paid",
    sessionId: "maya-payment-001",
    amount: 50000,
    currency: "PHP",
    raw: {
      id: "maya-payment-001",
      paymentStatus: "PAYMENT_SUCCESS",
    },
  };

  function createEventDocument(processed = false) {
    return {
      processed,
      note: "",
      save: jest.fn().mockResolvedValue(undefined),
    };
  }

  function configureProvider({
    name = "maya",
    event = paidEvent,
  } = {}) {
    const provider = {
      name,
      verifyWebhook: jest.fn().mockReturnValue(true),
      parseWebhookEvent: jest.fn().mockReturnValue(event),
      retrieveSession: jest.fn(),
    };

    getPaymentProvider.mockReturnValue(provider);

    return provider;
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("Signature verification", () => {
    it("passes Maya's raw body, signature, and timestamp to the provider", async () => {
      const eventDocument = createEventDocument();

      const ignoredEvent = {
        ...paidEvent,
        type: "ignored",
        sessionId: null,
      };

      const provider = configureProvider({
        event: ignoredEvent,
      });

      WebhookEvent.create.mockResolvedValue(eventDocument);

      const result = await webhookService.handle(
        rawBody,
        signature,
        timestamp
      );

      expect(provider.verifyWebhook).toHaveBeenCalledWith(
        rawBody,
        signature,
        timestamp
      );

      expect(result).toEqual({
        received: true,
        duplicate: false,
      });

      expect(eventDocument.processed).toBe(true);
      expect(eventDocument.note).toBe("Ignored event type");
      expect(eventDocument.save).toHaveBeenCalledTimes(1);
    });

    it("rejects an invalid Maya signature", async () => {
      const provider = configureProvider();

      provider.verifyWebhook.mockReturnValue(false);

      await expect(
        webhookService.handle(
          rawBody,
          signature,
          timestamp
        )
      ).rejects.toThrow("Webhook signature is invalid");

      expect(WebhookEvent.create).not.toHaveBeenCalled();
      expect(provider.parseWebhookEvent).not.toHaveBeenCalled();
    });

    it("preserves PayMongo's two-argument signature verification", async () => {
      const ignoredEvent = {
        ...paidEvent,
        type: "ignored",
        sessionId: null,
      };

      const provider = configureProvider({
        name: "paymongo",
        event: ignoredEvent,
      });

      WebhookEvent.create.mockResolvedValue(
        createEventDocument()
      );

      await webhookService.handle(
        rawBody,
        signature,
        timestamp
      );

      expect(provider.verifyWebhook).toHaveBeenCalledWith(
        rawBody,
        signature
      );

      expect(provider.verifyWebhook).toHaveBeenCalledTimes(1);
    });
  });

  describe("Duplicate event protection", () => {
    it("acknowledges an already processed duplicate event", async () => {
      const provider = configureProvider();

      const existingDocument = createEventDocument(true);

      WebhookEvent.create.mockRejectedValue(
        Object.assign(
          new Error("Duplicate event"),
          { code: 11000 }
        )
      );

      WebhookEvent.findOne.mockResolvedValue(
        existingDocument
      );

      const result = await webhookService.handle(
        rawBody,
        signature,
        timestamp
      );

      expect(result).toEqual({
        received: true,
        duplicate: true,
      });

      expect(WebhookEvent.findOne).toHaveBeenCalledWith({
        eventId: paidEvent.eventId,
      });

      expect(existingDocument.save).not.toHaveBeenCalled();
      expect(provider.retrieveSession).not.toHaveBeenCalled();
    });
  });

  describe("Payment processing", () => {
    it("queues Maya payment events without processing them synchronously", async () => {
      const provider = configureProvider();

      const eventDocument = createEventDocument();

      WebhookEvent.create.mockResolvedValue(eventDocument);

      const result = await webhookService.handle(
        rawBody,
        signature,
        timestamp
      );

      expect(WebhookEvent.create).toHaveBeenCalledWith({
        eventId: paidEvent.eventId,
        provider: "maya",
        type: "payment.paid",
        sessionId: "maya-payment-001",
        payload: paidEvent.raw,
      });

      expect(result).toEqual({
        received: true,
        duplicate: false,
        queued: true,
      });

      expect(eventDocument.processed).toBe(false);
      expect(eventDocument.save).not.toHaveBeenCalled();

      expect(Order.findOne).not.toHaveBeenCalled();
      expect(provider.retrieveSession).not.toHaveBeenCalled();
      expect(paymentService.markPaid).not.toHaveBeenCalled();
    });

    it("verifies the gateway payment before marking the order paid", async () => {
      const provider = configureProvider({
        name: "paymongo",
      });

      const eventDocument = createEventDocument();

      const order = {
        _id: "order-001",
        status: "pending_payment",
        total: 50000,
        paymentSessionId: "maya-payment-001",
      };

      const verifiedPayment = {
        sessionId: "maya-payment-001",
        status: "paid",
        amount: 50000,
        currency: "PHP",
      };

      const updatedOrder = {
        ...order,
        status: "paid",
        amountMismatch: false,
      };

      WebhookEvent.create.mockResolvedValue(eventDocument);
      Order.findOne.mockResolvedValue(order);

      provider.retrieveSession.mockResolvedValue(
        verifiedPayment
      );

      paymentService.markPaid.mockResolvedValue(
        updatedOrder
      );

      const result = await webhookService.handle(
        rawBody,
        signature,
        timestamp
      );

      expect(Order.findOne).toHaveBeenCalledWith({
        paymentSessionId: "maya-payment-001",
      });

      expect(provider.retrieveSession).toHaveBeenCalledWith(
        "maya-payment-001"
      );

      expect(paymentService.markPaid).toHaveBeenCalledWith(
        order,
        verifiedPayment,
        "webhook",
        `Payment confirmed by webhook ${paidEvent.eventId}`
      );

      expect(eventDocument.processed).toBe(true);
      expect(eventDocument.note).toBe("Order is paid");
      expect(eventDocument.save).toHaveBeenCalledTimes(1);

      expect(result).toEqual({
        received: true,
        duplicate: false,
      });
    });

    it("acknowledges a payment event when no matching order exists", async () => {
      configureProvider({
        name: "paymongo",
      });

      const eventDocument = createEventDocument();

      WebhookEvent.create.mockResolvedValue(eventDocument);
      Order.findOne.mockResolvedValue(null);

      const result = await webhookService.handle(
        rawBody,
        signature,
        timestamp
      );

      expect(eventDocument.processed).toBe(true);

      expect(eventDocument.note).toBe(
        "No order matches this payment session"
      );

      expect(paymentService.markPaid).not.toHaveBeenCalled();

      expect(result).toEqual({
        received: true,
        duplicate: false,
      });
    });

    it("does not mark an order paid when the gateway reports unpaid", async () => {
      const provider = configureProvider({
        name: "paymongo",
      });

      const eventDocument = createEventDocument();

      WebhookEvent.create.mockResolvedValue(eventDocument);

      Order.findOne.mockResolvedValue({
        _id: "order-001",
        status: "pending_payment",
      });

      provider.retrieveSession.mockResolvedValue({
        status: "unpaid",
        amount: null,
        currency: null,
      });

      await webhookService.handle(
        rawBody,
        signature,
        timestamp
      );

      expect(paymentService.markPaid).not.toHaveBeenCalled();
      expect(eventDocument.processed).toBe(false);

      expect(eventDocument.note).toBe(
        "Gateway does not report this session as paid"
      );

      expect(eventDocument.save).toHaveBeenCalledTimes(1);
    });

    it("leaves the event unprocessed when the gateway request fails", async () => {
      const provider = configureProvider({
        name: "paymongo",
      });

      const eventDocument = createEventDocument();

      WebhookEvent.create.mockResolvedValue(eventDocument);

      Order.findOne.mockResolvedValue({
        _id: "order-001",
        status: "pending_payment",
      });

      provider.retrieveSession.mockRejectedValue(
        new Error("Gateway unavailable")
      );

      await expect(
        webhookService.handle(
          rawBody,
          signature,
          timestamp
        )
      ).rejects.toThrow("Gateway unavailable");

      expect(eventDocument.processed).toBe(false);
      expect(eventDocument.save).not.toHaveBeenCalled();
      expect(paymentService.markPaid).not.toHaveBeenCalled();
    });
  });
});
