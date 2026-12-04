
const PayMongoProvider = require("./PayMongoProvider");
const MockPaymentProvider = require("./MockPaymentProvider");
const MayaCheckoutProvider = require("./MayaCheckoutProvider");

// Register available payment providers.
const registry = {
  paymongo: () => new PayMongoProvider(),
  mock: () => new MockPaymentProvider(),
  maya: () => new MayaCheckoutProvider(),
};

let instance = null;

// Factory Method: callers request the active provider.
function getPaymentProvider() {
  if (!instance) {
    const key = (process.env.PAYMENT_PROVIDER || "paymongo").toLowerCase();
    const create = registry[key];

    if (!create) {
      throw new Error(
        `Unknown PAYMENT_PROVIDER "${key}". Use: ${Object.keys(registry).join(", ")}`
      );
    }

    instance = create();
  }

  return instance;
}

// Used by tests to switch providers.
function resetPaymentProvider() {
  instance = null;
}

module.exports = {
  getPaymentProvider,
  resetPaymentProvider,
};
