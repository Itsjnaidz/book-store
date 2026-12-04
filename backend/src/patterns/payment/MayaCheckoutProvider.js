
const PaymentProvider = require("./PaymentProvider");
const AppError = require("../../utils/AppError");

const {
  verifyMayaWebhook,
  MAYA_SANDBOX_PUBLIC_KEYS,
} = require("./mayaWebhookSecurity");

const API = "https://pg-sandbox.paymaya.com";
const TIMEOUT_MS = 10000;

class MayaCheckoutProvider extends PaymentProvider {
  constructor({
    publicKey,
    secretKey,
    webhookPublicKeys,
  } = {}) {
    super();

    this.publicKey = publicKey || process.env.MAYA_PUBLIC_API_KEY;
    this.secretKey = secretKey || process.env.MAYA_SECRET_API_KEY;

    // This provider currently targets Maya Sandbox.
    this.webhookPublicKeys =
      webhookPublicKeys || MAYA_SANDBOX_PUBLIC_KEYS;

    if (!this.publicKey) {
      throw new Error("MAYA_PUBLIC_API_KEY is not set");
    }

    if (!this.secretKey) {
      throw new Error("MAYA_SECRET_API_KEY is not set");
    }

    if (
      !Array.isArray(this.webhookPublicKeys) ||
      this.webhookPublicKeys.length === 0
    ) {
      throw new Error("Maya webhook public keys are not configured");
    }
  }

  get name() {
    return "maya";
  }

  async _request(method, path, apiKey, body) {
    const auth = Buffer.from(`${apiKey}:`).toString("base64");

    let response;

    try {
      response = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Basic ${auth}`,
          Accept: "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      console.error("Maya request failed:", err.message);

      throw new AppError(
        502,
        "PAYMENT_GATEWAY_UNAVAILABLE",
        "The payment gateway is unavailable"
      );
    }

    const responseText = await response.text();
    let json = null;

    if (responseText) {
      try {
        json = JSON.parse(responseText);
      } catch {
        // Invalid or empty JSON response.
      }
    }

    if (!response.ok) {
      console.error("Maya API returned HTTP", response.status);

      throw new AppError(
        502,
        "PAYMENT_GATEWAY_ERROR",
        "The payment gateway rejected the request"
      );
    }

    if (!json || typeof json !== "object") {
      throw new AppError(
        502,
        "PAYMENT_GATEWAY_ERROR",
        "Unexpected response from payment gateway"
      );
    }

    return json;
  }

  async createCheckoutSession(
    order,
    { successUrl, cancelUrl, failureUrl } = {}
  ) {
    if (!order || !order._id) {
      throw new AppError(
        500,
        "INVALID_ORDER",
        "The order is invalid"
      );
    }

    // Our order total is stored in centavos.
    // Maya expects Philippine pesos.
    if (!Number.isInteger(order.total) || order.total <= 0) {
      throw new AppError(
        500,
        "INVALID_ORDER_AMOUNT",
        "The order amount is invalid"
      );
    }

    if (!successUrl || !cancelUrl) {
      throw new AppError(
        500,
        "INVALID_PAYMENT_REDIRECT_URL",
        "Payment redirect URLs are not configured"
      );
    }

    const orderId = order._id.toString();

    const payload = {
      totalAmount: {
        value: Number((order.total / 100).toFixed(2)),
        currency: "PHP",
      },
      requestReferenceNumber: orderId,
      redirectUrl: {
        success: successUrl,
        failure: failureUrl || cancelUrl,
        cancel: cancelUrl,
      },
      metadata: {
        orderId,
      },
    };

    const json = await this._request(
      "POST",
      "/checkout/v1/checkouts",
      this.publicKey,
      payload
    );

    if (
      typeof json.checkoutId !== "string" ||
      typeof json.redirectUrl !== "string"
    ) {
      throw new AppError(
        502,
        "PAYMENT_GATEWAY_ERROR",
        "Unexpected response from payment gateway"
      );
    }

    return {
      sessionId: json.checkoutId,
      checkoutUrl: json.redirectUrl,
    };
  }


async retrieveSession(sessionId) {
  if (!sessionId) {
    throw new AppError(
      400,
      "INVALID_PAYMENT_SESSION",
      "The payment session ID is required"
    );
  }

  const json = await this._request(
    "GET",
    `/payments/v1/payments/${encodeURIComponent(sessionId)}`,
    this.secretKey
  );

  // Support Maya's current and documented legacy response fields.
  const mayaStatus = json.paymentStatus || json.status;

  if (typeof mayaStatus !== "string") {
    throw new AppError(
      502,
      "PAYMENT_GATEWAY_ERROR",
      "Payment status was missing from the gateway response"
    );
  }

  let status = "unpaid";

  if (
    mayaStatus === "PAYMENT_SUCCESS" ||
    mayaStatus === "CAPTURED"
  ) {
    status = "paid";
  } else if (
    [
      "PAYMENT_EXPIRED",
      "PAYMENT_CANCELLED",
      "PAYMENT_FAILED",
      "AUTH_FAILED",
      "VOIDED",
      "REFUNDED",
      "CAPTURE_HOLD_EXPIRED",
    ].includes(mayaStatus)
  ) {
    status = "expired";
  }

  // Maya's amount values are in pesos.
  // Our order totals are stored in centavos.
  const amountValue =
    json.totalAmount?.value ?? json.amount ?? null;

  let amount = null;

  if (amountValue !== null) {
    const pesoValue = Number(amountValue);

    if (Number.isFinite(pesoValue) && pesoValue >= 0) {
      amount = Math.round(pesoValue * 100);
    }
  }

  const currency =
    json.totalAmount?.currency ||
    json.currency ||
    null;

  return {
    sessionId,
    status,
    amount,
    currency,
  };
}


  async expireSession(sessionId) {
    if (!sessionId) {
      throw new AppError(
        400,
        "INVALID_PAYMENT_SESSION",
        "The payment session ID is required"
      );
    }

    await this._request(
      "POST",
      `/payments/v1/payments/${encodeURIComponent(sessionId)}/cancel`,
      this.secretKey
    );

    return {
      sessionId,
      status: "expired",
    };
  }

  // Verify Maya's RSA-SHA256 signature and timestamp.
  verifyWebhook(rawBody, signatureHeader, timestampHeader) {
    return verifyMayaWebhook(
      rawBody,
      signatureHeader,
      timestampHeader,
      this.webhookPublicKeys
    );
  }

  // Convert Maya's payment notification into our shared event format.
  parseWebhookEvent(rawBody) {
    let body;

    try {
      body = JSON.parse(rawBody.toString("utf8"));
    } catch {
      throw new AppError(
        400,
        "INVALID_JSON",
        "Malformed webhook body"
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new AppError(
        400,
        "INVALID_WEBHOOK",
        "Unrecognized webhook payload"
      );
    }

    // paymentStatus is used by current Maya Checkout webhooks.
    // status is accepted for compatibility with the security example.
    const mayaStatus = body.paymentStatus || body.status;

    if (
      typeof body.id !== "string" ||
      !body.id.trim() ||
      typeof mayaStatus !== "string" ||
      !mayaStatus.trim()
    ) {
      throw new AppError(
        400,
        "INVALID_WEBHOOK",
        "Unrecognized webhook payload"
      );
    }

    const amountValue =
      body.totalAmount?.value ?? body.amount ?? null;

    let amount = null;

    if (amountValue !== null) {
      const pesoValue = Number(amountValue);

      if (Number.isFinite(pesoValue)) {
        amount = Math.round(pesoValue * 100);
      }
    }

    const currency =
      body.totalAmount?.currency || body.currency || null;

    return {
      // Different payment statuses must be recorded separately.
      eventId: `maya:${body.id}:${mayaStatus}`,

      type:
        mayaStatus === "PAYMENT_SUCCESS"
          ? "payment.paid"
          : "ignored",

      sessionId: body.id,
      amount,
      currency,
      raw: body,
    };
  }
}

module.exports = MayaCheckoutProvider;
