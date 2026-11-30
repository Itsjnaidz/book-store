require("dotenv").config();
require("../config/db");

const PaymentProvider = require("../patterns/payment/PaymentProvider");
const PayMongoProvider = require("../patterns/payment/PayMongoProvider");
const MockPaymentProvider = require("../patterns/payment/MockPaymentProvider");
const { getPaymentProvider } = require("../patterns/payment");
const { sign } = require("../patterns/payment/signature");

let failed = 0;
function check(label, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}
function throws(fn) {
  try { fn(); return false; } catch (e) { return true; }
}

async function run() {
  // 1. Abstract class cannot be used directly
  check("PaymentProvider cannot be instantiated", throws(() => new PaymentProvider()));

  // 2. A subclass that skips the contract fails loudly
  class Broken extends PaymentProvider {}
  const broken = new Broken();
  let brokenFailed = false;
  try { await broken.createCheckoutSession({}, {}); } catch (e) { brokenFailed = /must implement/.test(e.message); }
  check("Incomplete subclass throws 'must implement'", brokenFailed);

  // 3. Mock flow, used through the base type
  const mock = new MockPaymentProvider();
  check("Mock is a PaymentProvider", mock instanceof PaymentProvider);
  const session = await mock.createCheckoutSession({ _id: "o1", total: 10000 });
  check("Mock unpaid at first", (await mock.retrieveSession(session.sessionId)).status === "unpaid");
  mock.markPaid(session.sessionId);
  const after = await mock.retrieveSession(session.sessionId);
  check("Mock paid with amount 10000", after.status === "paid" && after.amount === 10000);

  const body = { id: "evt_1", type: "payment.paid", sessionId: session.sessionId, amount: 10000, currency: "PHP" };
  const signed = mock.signPayload(body);
  check("Mock accepts valid signature", mock.verifyWebhook(Buffer.from(signed.rawBody), signed.signature));
  check("Mock rejects tampered body", !mock.verifyWebhook(Buffer.from(signed.rawBody + " "), signed.signature));
  check("Mock rejects missing signature", !mock.verifyWebhook(Buffer.from(signed.rawBody), undefined));

  // 4. PayMongo signature check (no network, dummy secrets)
  const pm = new PayMongoProvider({ secretKey: "sk_test_dummy", webhookSecret: "whsk_dummy" });
  const raw = JSON.stringify({
    data: {
      id: "evt_abc",
      attributes: {
        type: "checkout_session.payment.paid",
        data: { id: "cs_123", attributes: { payments: [{ attributes: { amount: 5000, currency: "PHP", status: "paid" } }] } },
      },
    },
  });
  const t = Math.floor(Date.now() / 1000);
  const header = `t=${t},te=${sign("whsk_dummy", t, raw)},li=`;
  check("PayMongo accepts valid signature", pm.verifyWebhook(Buffer.from(raw), header));
  check("PayMongo rejects wrong secret", !new PayMongoProvider({ secretKey: "sk_test_dummy", webhookSecret: "other" }).verifyWebhook(Buffer.from(raw), header));
  const evt = pm.parseWebhookEvent(Buffer.from(raw));
  check("PayMongo event parsed", evt.type === "payment.paid" && evt.sessionId === "cs_123" && evt.amount === 5000);

  // 5. Factory
  process.env.PAYMENT_PROVIDER = "mock";
  check("Factory returns mock when configured", getPaymentProvider().name === "mock");

  // 6. Real PayMongo sandbox call (only if a key is configured)
  if (process.env.PAYMONGO_SECRET_KEY) {
    try {
      const real = new PayMongoProvider();
      const s = await real.createCheckoutSession(
        { _id: "smoke-test-order", total: 15000 },
        { successUrl: "http://localhost:5173/payment/success", cancelUrl: "http://localhost:5173/payment/cancelled" }
      );
      check("PayMongo returned a checkout session", /^cs_/.test(s.sessionId));
      console.log("  Open this URL to see the hosted checkout:", s.checkoutUrl);
      const r = await real.retrieveSession(s.sessionId);
      check("PayMongo session status is unpaid", r.status === "unpaid");
    } catch (e) {
      check(`PayMongo sandbox call (${e.code || e.message})`, false);
    }
  } else {
    console.log("SKIP  PayMongo sandbox call (PAYMONGO_SECRET_KEY not set)");
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

run();