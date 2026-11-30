require("dotenv").config();
require("../config/db");

process.env.PAYMENT_PROVIDER = "mock"; // tests only
const mongoose = require("mongoose");
const Order = require("../models/Order");
const StockReservation = require("../models/StockReservation");
const AppError = require("../utils/AppError");
const paymentService = require("../services/paymentService");
const expiryService = require("../services/expiryService");
const { getPaymentProvider } = require("../patterns/payment");

let failed = 0;
function check(label, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}

const PAST = () => new Date(Date.now() - 1000);
const FUTURE = () => new Date(Date.now() + 30 * 60 * 1000);

async function makeOrder(userId, total, { status = "pending_payment", expiresAt = FUTURE() } = {}) {
  const order = await Order.create({
    user: userId,
    items: [],
    subtotal: total - 5000,
    shippingFee: 5000,
    total,
    status,
    statusHistory: [{ status, actor: "test", note: "test order" }],
    shipping: { fullName: "Test", phone: "09171234567", address: "123 Main Street", city: "Iligan City" },
  });
  await StockReservation.create({
    order: order._id,
    book: new mongoose.Types.ObjectId(),
    quantity: 1,
    expiresAt,
    status: "active",
  });
  return order;
}

// A pending order with a real (mock) gateway session
async function started(userId, total) {
  const order = await makeOrder(userId, total);
  await paymentService.startPayment(order._id, userId);
  const sid = (await Order.findById(order._id)).paymentSessionId;
  return { order, sid };
}

const age = (order) => StockReservation.updateMany({ order: order._id }, { expiresAt: PAST() });
const count = (order, status) => StockReservation.countDocuments({ order: order._id, status });

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const userId = new mongoose.Types.ObjectId();
  const provider = getPaymentProvider();
  const orders = [];
  const track = (o) => {
    orders.push(o._id);
    return o;
  };

  try {
    // A. Not expired yet
    const A = track(await makeOrder(userId, 15000));
    // B. Expired, never started payment
    const B = track(await makeOrder(userId, 15000, { expiresAt: PAST() }));
    // C. Paid at the gateway, webhook missed
    const c = await started(userId, 15000);
    const C = track(c.order);
    provider.markPaid(c.sid);
    await age(C);
    // D. Unpaid session
    const d = await started(userId, 15000);
    const D = track(d.order);
    await age(D);
    // E. Gateway outage for this order only
    const e = await started(userId, 15000);
    const E = track(e.order);
    await age(E);
    const original = provider.retrieveSession.bind(provider);
    provider.retrieveSession = async (sid) => {
      if (sid === e.sid) throw new AppError(502, "PAYMENT_GATEWAY_UNAVAILABLE", "down");
      return original(sid);
    };
    // F. Paid with the wrong amount
    const f = await started(userId, 15000);
    const F = track(f.order);
    provider.sessions.get(f.sid).amount = 100;
    provider.markPaid(f.sid);
    await age(F);
    // G. Paid order whose reservation was never completed
    const G = track(await makeOrder(userId, 15000, { status: "paid", expiresAt: PAST() }));
    // H. Cancelled order whose stock was never released
    const H = track(await makeOrder(userId, 15000, { status: "cancelled", expiresAt: PAST() }));

    const ids = orders;

    // First sweep
    let s = await expiryService.sweepOnce({ onlyOrders: ids });
    check("sweep checked the 7 expired reservations", s.checked === 7);
    check("A: not-yet-expired order untouched", (await Order.findById(A._id)).status === "pending_payment" && (await count(A, "active")) === 1);
    check("B: unpaid order with no session expired", (await Order.findById(B._id)).status === "expired" && (await count(B, "released")) === 1);

    const oc = await Order.findById(C._id);
    check("C: missed webhook recovered, order paid by system", oc.status === "paid" && oc.statusHistory[1].actor === "system");
    check("C: reservation completed", (await count(C, "completed")) === 1);

    check("D: unpaid session expired the order", (await Order.findById(D._id)).status === "expired");
    check("D: gateway session expired too", provider.sessions.get(d.sid).status === "expired");

    check("E: gateway outage leaves the order untouched", (await Order.findById(E._id)).status === "pending_payment" && (await count(E, "active")) === 1);
    check("E: outage counted as failed", s.failed === 1);

    const of = await Order.findById(F._id);
    check("F: mismatched payment never expired", of.status === "pending_payment" && of.amountMismatch === true && s.review === 1);

    check("G: paid order's reservation repaired", (await count(G, "completed")) === 1);
    check("H: cancelled order's stock released", (await count(H, "released")) === 1);
    check("stats add up (1 paid, 2 expired, 2 healed)", s.paid === 1 && s.expired === 2 && s.healed === 2);

    // Gateway recovers: E is retried and expired
    delete provider.retrieveSession; // back to the real method
    s = await expiryService.sweepOnce({ onlyOrders: ids });
    check("E: expired once the gateway is back", (await Order.findById(E._id)).status === "expired" && s.failed === 0);

    // Nothing left to do except F, which waits for an admin
    s = await expiryService.sweepOnce({ onlyOrders: ids });
    check("repeat sweep changes nothing", s.paid === 0 && s.expired === 0 && s.healed === 0);
    check("F still waits for admin review", (await Order.findById(F._id)).status === "pending_payment");

    // Cancelling an order closes its gateway session
    const g = await started(userId, 15000);
    track(g.order);
    const orderService = require("../services/orderService");
    await orderService.cancelMyOrder(g.order._id, userId);
    check("cancel expires the gateway session", provider.sessions.get(g.sid).status === "expired");

    // Retrying payment expires the old link
    const h = await started(userId, 15000);
    track(h.order);
    await paymentService.startPayment(h.order._id, userId);
    check("retry expires the old session", provider.sessions.get(h.sid).status === "expired");
    check("retry creates a different session", (await Order.findById(h.order._id)).paymentSessionId !== h.sid);
  } finally {
    await Order.deleteMany({ _id: { $in: orders } });
    await StockReservation.deleteMany({ order: { $in: orders } });
    await mongoose.disconnect();
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});