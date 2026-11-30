const PaymentProvider = require("./PaymentProvider");
const AppError = require("../../utils/AppError");
const { verifyHeader } = require("./signature");

const API = "https://api.paymongo.com/v1";
const TIMEOUT_MS = 10000;

class PayMongoProvider extends PaymentProvider {
  constructor({ secretKey, webhookSecret, methods } = {}) {
    super();
    this.secretKey = secretKey || process.env.PAYMONGO_SECRET_KEY;
    this.webhookSecret = webhookSecret || process.env.PAYMONGO_WEBHOOK_SECRET;
    this.methods = (methods || process.env.PAYMONGO_METHODS || "gcash,card,paymaya")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);

    if (!this.secretKey) {
      throw new Error("PAYMONGO_SECRET_KEY is not set");
    }
  }

  get name() {
    return "paymongo";
  }

  // Test keys sign with "te", live keys with "li"
  get signatureField() {
    return this.secretKey.startsWith("sk_live") ? "li" : "te";
  }

  async _request(method, path, body) {
    const auth = Buffer.from(`${this.secretKey}:`).toString("base64");
    try {
      const res = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok) {
        // Log the detail on the server only, never send it to the client
        console.error("PayMongo error:", res.status, JSON.stringify(json));
        throw new AppError(502, "PAYMENT_GATEWAY_ERROR", "The payment gateway rejected the request");
      }
      return json;
    } catch (err) {
      if (err instanceof AppError) throw err;
      console.error("PayMongo request failed:", err.message);
      throw new AppError(502, "PAYMENT_GATEWAY_UNAVAILABLE", "The payment gateway is unavailable");
    }
  }

  async createCheckoutSession(order, { successUrl, cancelUrl }) {
    const payload = {
      data: {
        attributes: {
          // One line holds the final total (after coupon and shipping)
          line_items: [
            {
              currency: "PHP",
              amount: order.total, // centavos
              name: `Order ${order._id}`,
              quantity: 1,
            },
          ],
          payment_method_types: this.methods,
          description: `Order ${order._id}`,
          reference_number: order._id.toString(),
          metadata: { orderId: order._id.toString() },
          success_url: successUrl,
          cancel_url: cancelUrl,
          send_email_receipt: false,
          show_description: true,
          show_line_items: true,
        },
      },
    };

    const json = await this._request("POST", "/checkout_sessions", payload);
    const data = json && json.data;
    if (!data || !data.id || !data.attributes || !data.attributes.checkout_url) {
      console.error("PayMongo: unexpected checkout session response");
      throw new AppError(502, "PAYMENT_GATEWAY_ERROR", "Unexpected response from payment gateway");
    }
    return { sessionId: data.id, checkoutUrl: data.attributes.checkout_url };
  }

  async retrieveSession(sessionId) {
    const json = await this._request("GET", `/checkout_sessions/${encodeURIComponent(sessionId)}`);
    const attrs = json.data.attributes;
    const payments = attrs.payments || [];
    const paid = payments.find((p) => p.attributes && p.attributes.status === "paid");

    let status = "unpaid";
    if (paid) status = "paid";
    else if (attrs.status === "expired") status = "expired";

    return {
      sessionId,
      status,
      amount: paid ? paid.attributes.amount : null,
      currency: paid ? paid.attributes.currency : null,
    };
  }

async expireSession(sessionId) {
    await this._request("POST", `/checkout_sessions/${encodeURIComponent(sessionId)}/expire`);
    return { sessionId, status: "expired" };
  }

  verifyWebhook(rawBody, signatureHeader) {
    return verifyHeader(this.webhookSecret, signatureHeader, rawBody, this.signatureField);
  }

  parseWebhookEvent(rawBody) {
    let body;
    try {
      body = JSON.parse(rawBody.toString("utf8"));
    } catch (e) {
      throw new AppError(400, "INVALID_JSON", "Malformed webhook body");
    }

    const event = body && body.data;
    const attrs = event && event.attributes;
    if (!event || !event.id || !attrs || !attrs.type) {
      throw new AppError(400, "INVALID_WEBHOOK", "Unrecognized webhook payload");
    }

    // Only a paid checkout session matters for now. Everything else is
    // acknowledged and ignored. Failed and expired payments are handled by
    // reconciliation and the expiry sweep in a later step.
    if (attrs.type === "checkout_session.payment.paid") {
      const session = attrs.data;
      const payment = session.attributes.payments && session.attributes.payments[0];
      return {
        eventId: event.id,
        type: "payment.paid",
        sessionId: session.id,
        amount: payment ? payment.attributes.amount : null,
        currency: payment ? payment.attributes.currency : null,
        raw: body,
      };
    }

    return { eventId: event.id, type: "ignored", sessionId: null, amount: null, currency: null, raw: body };
  }
}

module.exports = PayMongoProvider;