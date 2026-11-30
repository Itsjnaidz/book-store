const crypto = require("crypto");
const PaymentProvider = require("./PaymentProvider");
const AppError = require("../../utils/AppError");
const { sign, verifyHeader } = require("./signature");

// FOR AUTOMATED TESTS AND OFFLINE DEVELOPMENT ONLY.
// Production and the defense demo use PayMongoProvider.
class MockPaymentProvider extends PaymentProvider {
  constructor({ webhookSecret } = {}) {
    super();
    this.webhookSecret = webhookSecret || process.env.MOCK_WEBHOOK_SECRET || "mock_webhook_secret";
    this.sessions = new Map(); // sessionId -> { amount, status }
  }

  get name() {
    return "mock";
  }

  async createCheckoutSession(order) {
    const sessionId = `mock_cs_${crypto.randomUUID()}`;
    this.sessions.set(sessionId, { amount: order.total, status: "unpaid" });
    return { sessionId, checkoutUrl: `https://mock.local/pay/${sessionId}` };
  }

  async retrieveSession(sessionId) {
    const s = this.sessions.get(sessionId);
    if (!s) throw new AppError(404, "SESSION_NOT_FOUND", "Payment session not found");
    return {
      sessionId,
      status: s.status,
      amount: s.status === "paid" ? s.amount : null,
      currency: s.status === "paid" ? "PHP" : null,
    };
  }
  async expireSession(sessionId) {
    const s = this.sessions.get(sessionId);
    if (!s) throw new AppError(404, "SESSION_NOT_FOUND", "Payment session not found");
    if (s.status === "unpaid") s.status = "expired";
    return { sessionId, status: s.status };
  }
  verifyWebhook(rawBody, signatureHeader) {
    return verifyHeader(this.webhookSecret, signatureHeader, rawBody, "te");
  }

  parseWebhookEvent(rawBody) {
    let body;
    try {
      body = JSON.parse(rawBody.toString("utf8"));
    } catch (e) {
      throw new AppError(400, "INVALID_JSON", "Malformed webhook body");
    }
    if (!body.id || !body.type) {
      throw new AppError(400, "INVALID_WEBHOOK", "Unrecognized webhook payload");
    }
    return {
      eventId: body.id,
      type: body.type === "payment.paid" ? "payment.paid" : "ignored",
      sessionId: body.sessionId || null,
      amount: body.amount ?? null,
      currency: body.currency || null,
      raw: body,
    };
  }

  // ---- Test helpers (not part of the abstract contract) ----
  markPaid(sessionId) {
    const s = this.sessions.get(sessionId);
    if (s) s.status = "paid";
  }

  signPayload(payload) {
    const raw = typeof payload === "string" ? payload : JSON.stringify(payload);
    const t = Math.floor(Date.now() / 1000);
    return { rawBody: raw, signature: `t=${t},te=${sign(this.webhookSecret, t, raw)}` };
  }
}

module.exports = MockPaymentProvider;