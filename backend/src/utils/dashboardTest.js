require("dotenv").config();
require("../config/db");

const mongoose = require("mongoose");
const Order = require("../models/Order");
const dashboardService = require("../services/dashboardService");

let failed = 0;
function check(label, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}

function makeOrder(userId, fields) {
  return Order.create({
    user: userId,
    items: [],
    subtotal: fields.total,
    total: fields.total,
    shipping: { fullName: "Test", phone: "09171234567", address: "123 Main Street", city: "Iligan City" },
    statusHistory: [{ status: fields.status, actor: "test", note: "test order" }],
    ...fields,
  });
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const userId = new mongoose.Types.ObjectId();
  const ids = [];

  try {
    const before = await dashboardService.getDashboard();

    const made = await Promise.all([
      makeOrder(userId, { status: "paid", total: 15000, discount: 1000 }),
      makeOrder(userId, { status: "delivered", total: 8000 }),
      makeOrder(userId, { status: "pending_payment", total: 5000 }),
      makeOrder(userId, { status: "pending_payment", total: 7000, amountMismatch: true }),
      makeOrder(userId, { status: "cancelled", total: 9000 }),
    ]);
    made.forEach((o) => ids.push(o._id));

    const after = await dashboardService.getDashboard();

    check("paid orders +2 (paid and delivered)", after.sales.paidOrders - before.sales.paidOrders === 2);
    check("gross sales +23000 (cancelled and pending excluded)", after.sales.grossSales - before.sales.grossSales === 23000);
    check("discounts given +1000", after.sales.discountsGiven - before.sales.discountsGiven === 1000);
    check("pending orders +2", after.orders.pending - before.orders.pending === 2);
    check("needs review +1", after.needsReview - before.needsReview === 1);
    check("cancelled count +1", after.orders.byStatus.cancelled - before.orders.byStatus.cancelled === 1);
    check("every status is present", Object.keys(after.orders.byStatus).length === 7);

    // Reconciles with a direct count
    const direct = await Order.countDocuments({ status: { $in: ["paid", "processing", "shipped", "delivered"] } });
    check("paid orders match a direct database count", after.sales.paidOrders === direct);

    let code = null;
    try {
      await dashboardService.getDashboard({ threshold: "abc" });
    } catch (e) {
      code = e.code;
    }
    check("bad threshold is rejected", code === "VALIDATION_ERROR");

    const low = await dashboardService.getDashboard({ threshold: 0 });
    check("low-stock list only holds books at or below the threshold", low.inventory.lowStock.every((b) => b.stock <= 0));
  } finally {
    await Order.deleteMany({ _id: { $in: ids } });
    await mongoose.disconnect();
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});