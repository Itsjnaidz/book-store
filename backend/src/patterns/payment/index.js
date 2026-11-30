const PayMongoProvider = require("./PayMongoProvider");
const MockPaymentProvider = require("./MockPaymentProvider");

// To add a provider: write the subclass, then add one line here
const registry = {
  paymongo: () => new PayMongoProvider(),
  mock: () => new MockPaymentProvider(),
};

let instance = null;

// Factory Method: callers ask for "the provider" and never name a concrete class
function getPaymentProvider() {
  if (!instance) {
    const key = (process.env.PAYMENT_PROVIDER || "paymongo").toLowerCase();
    const create = registry[key];
    if (!create) {
      throw new Error(`Unknown PAYMENT_PROVIDER "${key}". Use: ${Object.keys(registry).join(", ")}`);
    }
    instance = create();
  }
  return instance;
}

// Used by tests to switch providers
function resetPaymentProvider() {
  instance = null;
}

module.exports = { getPaymentProvider, resetPaymentProvider };