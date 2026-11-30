require("dotenv").config();
require("../config/db"); // Apply the project's DNS configuration
process.env.PAYMENT_PROVIDER = "mock"; // tests only
const mongoose = require("mongoose");
const Order = require("../models/Order");
const StockReservation = require("../models/StockReservation");
const paymentService = require("../services/paymentService");
const { getPaymentProvider } = require("../patterns/payment");

let failed = 0;
function check(label, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}
async function errorCode(fn) {
  try {
    await fn();
    return null;
  } catch (e) {
    return e.code;
  }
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

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const userId = new mongoose.Types.ObjectId();
  const provider = getPaymentProvider();
  const ids = [];

  try {
    check("factory returned the mock provider", provider.name === "mock");

    // 1. Start payment, unpaid, then paid
    const o1 = await makeOrder(userId, 15000);
    ids.push(o1._id);
    const p = await paymentService.startPayment(o1._id, userId);
    check("checkout URL returned", p.checkoutUrl.startsWith("https://mock.local/pay/"));
    const saved = await Order.findById(o1._id);
    check("session id stored on the order", !!saved.paymentSessionId);

    let s = await paymentService.checkPaymentStatus(o1._id, userId);
    check("unpaid session leaves order pending_payment", s.paymentStatus === "unpaid" && s.orderStatus === "pending_payment");

    provider.markPaid(saved.paymentSessionId);
    s = await paymentService.checkPaymentStatus(o1._id, userId);
    check("verified payment marks the order paid", s.paymentStatus === "paid" && s.orderStatus === "paid");
    check("reservation completed", (await StockReservation.countDocuments({ order: o1._id, status: "completed" })) === 1);

    await paymentService.checkPaymentStatus(o1._id, userId);
    const again = await Order.findById(o1._id);
    check("repeating the check does not add history (idempotent)", again.statusHistory.length === 2);
    check("paying a paid order is rejected", (await errorCode(() => paymentService.startPayment(o1._id, userId))) === "ORDER_ALREADY_PAID");

    // 2. Amount mismatch
    const o2 = await makeOrder(userId, 20000);
    ids.push(o2._id);
    await paymentService.startPayment(o2._id, userId);
    const sid2 = (await Order.findById(o2._id)).paymentSessionId;
    provider.sessions.get(sid2).amount = 100; // gateway "reports" the wrong amount
    provider.markPaid(sid2);
    s = await paymentService.checkPaymentStatus(o2._id, userId);
    check("mismatch is NOT marked paid", s.orderStatus === "pending_payment" && s.paymentStatus === "under_review");
    await paymentService.checkPaymentStatus(o2._id, userId);
    const m = await Order.findById(o2._id);
    check("mismatch flagged once", m.amountMismatch === true && m.statusHistory.length === 2);

    // 3. Expired session releases the order
    const o3 = await makeOrder(userId, 12000);
    ids.push(o3._id);
    await paymentService.startPayment(o3._id, userId);
    const sid3 = (await Order.findById(o3._id)).paymentSessionId;
    provider.sessions.get(sid3).status = "expired";
    s = await paymentService.checkPaymentStatus(o3._id, userId);
    check("expired session closes the order", s.orderStatus === "expired" && s.paymentStatus === "expired");
    check("reservation released", (await StockReservation.countDocuments({ order: o3._id, status: "released" })) === 1);
    check("expired order cannot be paid", (await errorCode(() => paymentService.startPayment(o3._id, userId))) === "ORDER_NOT_PAYABLE");

    // 4. Ownership
    const other = new mongoose.Types.ObjectId();
    check("another user gets ORDER_NOT_FOUND", (await errorCode(() => paymentService.checkPaymentStatus(o1._id, other))) === "ORDER_NOT_FOUND");
  } finally {
    await Order.deleteMany({ _id: { $in: ids } });
    await StockReservation.deleteMany({ order: { $in: ids } });
    await mongoose.disconnect();
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});