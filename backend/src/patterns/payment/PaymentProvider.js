// Abstract base class. It defines the contract; it cannot be used directly.
class PaymentProvider {
  constructor() {
    if (new.target === PaymentProvider) {
      throw new Error("PaymentProvider is abstract and cannot be instantiated directly");
    }
  }

  _notImplemented(method) {
    throw new Error(`${this.constructor.name} must implement ${method}()`);
  }

  get name() {
    return this._notImplemented("name");
  }

  // order: our Order document. urls: { successUrl, cancelUrl }
  // returns: { sessionId, checkoutUrl }
  async createCheckoutSession(order, urls) {
    return this._notImplemented("createCheckoutSession");
  }

  // Asks the gateway for the real status of a session (used for reconciliation)
  // returns: { sessionId, status: "paid" | "unpaid" | "expired", amount, currency }
  async retrieveSession(sessionId) {
    return this._notImplemented("retrieveSession");
  }

    // Stops a session from being paid any more (best effort, used when an order is closed)
  // returns: { sessionId, status: "expired" }
  async expireSession(sessionId) {
    return this._notImplemented("expireSession");
  }

  // true only if the signature matches the RAW request body
  verifyWebhook(rawBody, signatureHeader) {
    return this._notImplemented("verifyWebhook");
  }

  // Turns the gateway's event into one shape our code understands
  // returns: { eventId, type: "payment.paid" | "ignored", sessionId, amount, currency, raw }
  parseWebhookEvent(rawBody) {
    return this._notImplemented("parseWebhookEvent");
  }
}

module.exports = PaymentProvider;