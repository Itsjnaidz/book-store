
process.env.JWT_SECRET = "test-secret-for-jest-only";
process.env.JWT_EXPIRES_IN = "1d";

jest.mock("../src/services/webhookService", () => ({
  handle: jest.fn(),
}));

jest.mock("../src/patterns/payment", () => ({
  getPaymentProvider: jest.fn(),
}));

const request = require("supertest");
const app = require("../src/app");

const AppError = require("../src/utils/AppError");
const webhookService = require("../src/services/webhookService");
const paymentFactory = require("../src/patterns/payment");

describe("Payment Webhook Controller", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    webhookService.handle.mockResolvedValue({
      received: true,
      duplicate: false,
    });
  });

  it("preserves the raw Buffer for Maya application/json requests", async () => {
    paymentFactory.getPaymentProvider.mockReturnValue({
      name: "maya",
    });

    const payload = {
      id: "maya-payment-001",
      paymentStatus: "PAYMENT_SUCCESS",
      amount: 500,
      currency: "PHP",
    };

    const rawJson = JSON.stringify(payload);

    const signature = "nonce=test-nonce,v1=test-signature";
    const timestamp = String(Date.now());

    const response = await request(app)
      .post("/api/v1/webhooks/payment")
      .set("Content-Type", "application/json")
      .set("X-Maya-Webhook-Signature", signature)
      .set("X-Maya-Webhook-Timestamp", timestamp)
      .send(rawJson)
      .expect(200);

    expect(response.body.success).toBe(true);

    expect(webhookService.handle).toHaveBeenCalledWith(
      expect.any(Buffer),
      signature,
      timestamp
    );

    const receivedBody = webhookService.handle.mock.calls[0][0];

    expect(Buffer.isBuffer(receivedBody)).toBe(true);
    expect(receivedBody.toString("utf8")).toBe(rawJson);
  });

  it("rejects missing Maya signature headers", async () => {
    paymentFactory.getPaymentProvider.mockReturnValue({
      name: "maya",
    });

    webhookService.handle.mockRejectedValue(
      new AppError(
        401,
        "INVALID_SIGNATURE",
        "Webhook signature is invalid"
      )
    );

    const payload = {
      id: "maya-payment-002",
      paymentStatus: "PAYMENT_SUCCESS",
    };

    const response = await request(app)
      .post("/api/v1/webhooks/payment")
      .set("Content-Type", "application/json")
      .send(JSON.stringify(payload))
      .expect(401);

    expect(response.body.success).toBe(false);

    expect(webhookService.handle).toHaveBeenCalledWith(
      expect.any(Buffer),
      undefined,
      undefined
    );
  });

  it("preserves PayMongo signature header behavior", async () => {
    paymentFactory.getPaymentProvider.mockReturnValue({
      name: "paymongo",
    });

    const payload = {
      event: "payment.paid",
    };

    const rawJson = JSON.stringify(payload);
    const signature = "paymongo-test-signature";

    await request(app)
      .post("/api/v1/webhooks/payment")
      .set("Content-Type", "application/json")
      .set("Paymongo-Signature", signature)
      .send(rawJson)
      .expect(200);

    expect(webhookService.handle).toHaveBeenCalledWith(
      expect.any(Buffer),
      signature
    );
  });
});
