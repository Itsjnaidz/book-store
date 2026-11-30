require("dotenv").config();
require("../config/db");

process.env.PAYMENT_PROVIDER = "mock"; // tests only
const crypto = require("crypto");
const mongoose = require("mongoose");
const app = require("../app");
const Order = require("../models/Order");
const StockReservation = require("../models/StockReservation");
const WebhookEvent = require("../models/WebhookEvent");
const paymentService = require("../services/paymentService");
const { getPaymentProvider } = require("../patterns/payment");

let failed = 0;
function check(label, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}

async function makeOrder(userId, total) {
  const order = await Order.create({
    user: userId,
    items: [],
    subtotal: total - 5000,
    shippingFee: 5000,
    total,
    status: "pending_payment",
    statusHistory: [{ status: "pending_payment", actor: "test", note: "test order" }],
    shipping: { fullName: "Test", phone: "09171234567", address: "123 Main Street", city: "Iligan City" },
  });
  await StockReservation.create({
    order: order._id,
    book: new mongoose.Types.ObjectId(),
    quantity: 1,
    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
    status: "active",
  });
  return order;
}

async function startedOrder(userId, total) {
  const order = await makeOrder(userId, total);
  await paymentService.startPayment(order._id, userId);
  const sid = (await Order.findById(order._id)).paymentSessionId;
  return { order, sid };
}

async function post(base, raw, signature) {
  const headers = { "Content-Type": "application/json" };
  if (signature) headers["Paymongo-Signature"] = signature;
  const res = await fetch(`${base}/api/v1/webhooks/payment`, { method: "POST", headers, body: raw });
  return res.status;
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  const provider = getPaymentProvider();
  const userId = new mongoose.Types.ObjectId();
  const orderIds = [];
  const eventIds = [];
  const newEventId = () => {
    const id = `evt_${crypto.randomUUID()}`;
    eventIds.push(id);
    return id;
  };

  try {
    // A. Valid webhook marks the order paid
    const a = await startedOrder(userId, 15000);
    orderIds.push(a.order._id);
    provider.markPaid(a.sid);
    const evA = newEventId();
    const signedA = provider.signPayload({ id: evA, type: "payment.paid", sessionId: a.sid, amount: 15000, currency: "PHP" });
    check("valid signed webhook returns 200", (await post(base, signedA.rawBody, signedA.signature)) === 200);
    let o = await Order.findById(a.order._id);
    check("order is now paid, actor is webhook", o.status === "paid" && o.statusHistory[1].actor === "webhook");
    check("event stored and processed", (await WebhookEvent.findOne({ eventId: evA })).processed === true);

    // B. Replay changes nothing
    check("replay returns 200", (await post(base, signedA.rawBody, signedA.signature)) === 200);
    o = await Order.findById(a.order._id);
    check("replay adds no history row", o.statusHistory.length === 2);
    check("replay stores no second event", (await WebhookEvent.countDocuments({ eventId: evA })) === 1);

    // C-E. Rejected requests
    const b = await startedOrder(userId, 20000);
    orderIds.push(b.order._id);
    const evB = newEventId();
    const payloadB = { id: evB, type: "payment.paid", sessionId: b.sid, amount: 20000, currency: "PHP" };
    const signedB = provider.signPayload(payloadB);
    check("wrong signature returns 401", (await post(base, signedB.rawBody, "t=1,te=abc")) === 401);
    check("missing signature returns 401", (await post(base, signedB.rawBody, null)) === 401);
    const tampered = signedB.rawBody.replace('"amount":20000', '"amount":1');
    check("tampered body returns 401", tampered !== signedB.rawBody && (await post(base, tampered, signedB.signature)) === 401);
    check("rejected requests store nothing", (await WebhookEvent.countDocuments({ eventId: evB })) === 0);
    check("rejected requests change no order", (await Order.findById(b.order._id)).status === "pending_payment");

    // F. Unknown event type and malformed body
    const evF = newEventId();
    const signedF = provider.signPayload({ id: evF, type: "something.else" });
    check("unknown event type returns 200", (await post(base, signedF.rawBody, signedF.signature)) === 200);
    const evtF = await WebhookEvent.findOne({ eventId: evF });
    check("unknown event is ignored safely", evtF.processed === true && /Ignored/.test(evtF.note));
    const bad = provider.signPayload("not json");
    check("signed but malformed body returns 400", (await post(base, bad.rawBody, bad.signature)) === 400);

    // G-H. Webhook arrives but the gateway does not say paid, then it does
    const signedG = signedB; // valid signature, order B is still unpaid at the gateway
    check("webhook with unpaid session returns 200", (await post(base, signedG.rawBody, signedG.signature)) === 200);
    check("order stays pending_payment", (await Order.findById(b.order._id)).status === "pending_payment");
    check("event left unprocessed", (await WebhookEvent.findOne({ eventId: evB })).processed === false);
    provider.markPaid(b.sid);
    check("resent event returns 200", (await post(base, signedG.rawBody, signedG.signature)) === 200);
    check("order paid after gateway confirms", (await Order.findById(b.order._id)).status === "paid");
    check("event now processed", (await WebhookEvent.findOne({ eventId: evB })).processed === true);

    // I. Gateway amount differs from the order
    const c = await startedOrder(userId, 12000);
    orderIds.push(c.order._id);
    provider.sessions.get(c.sid).amount = 100;
    provider.markPaid(c.sid);
    const evC = newEventId();
    const signedC = provider.signPayload({ id: evC, type: "payment.paid", sessionId: c.sid, amount: 12000, currency: "PHP" });
    check("mismatch webhook returns 200", (await post(base, signedC.rawBody, signedC.signature)) === 200);
    const oc = await Order.findById(c.order._id);
    check("mismatched order is flagged, not paid", oc.status === "pending_payment" && oc.amountMismatch === true);
  } finally {
    await Order.deleteMany({ _id: { $in: orderIds } });
    await StockReservation.deleteMany({ order: { $in: orderIds } });
    await WebhookEvent.deleteMany({ eventId: { $in: eventIds } });
    server.close();
    await mongoose.disconnect();
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});