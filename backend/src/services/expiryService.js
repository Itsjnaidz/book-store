const Order = require("../models/Order");
const StockReservation = require("../models/StockReservation");
const orderService = require("./orderService");
const paymentService = require("./paymentService");

const BATCH = 50;

async function sweepOrder(id, stats) {
  const order = await Order.findById(id);
  if (!order) {
    console.error(`[sweep] Reservation points to a missing order ${id}`);
    stats.skipped++;
    return;
  }

  // Repair: the order is paid but its reservation was never marked completed
  if (paymentService.PAID_STATES.includes(order.status)) {
    await StockReservation.updateMany({ order: id, status: "active" }, { status: "completed" });
    stats.healed++;
    return;
  }

  // Repair: the order was closed but its stock was never released
  if (order.status !== "pending_payment") {
    await orderService.releaseReservations(id, `Order ${id} ${order.status}: stock released by sweep`);
    stats.healed++;
    return;
  }

  // Ask the gateway first: the customer may have paid and the webhook may have been missed
  const after = await paymentService.reconcile(order, "system");

  if (after.status !== "pending_payment") {
    if (paymentService.PAID_STATES.includes(after.status)) stats.paid++;
    else stats.expired++; // reconcile closed it because the session had expired
    return;
  }

  // Money arrived but the amount is wrong: an admin must decide, never expire it
  if (after.amountMismatch) {
    stats.review++;
    return;
  }

  await orderService.closeUnpaidOrder(
    after,
    "expired",
    "system",
    "Not paid before the stock reservation expired"
  );
  stats.expired++;
}

// onlyOrders is for tests, so they never touch other orders
async function sweepOnce({ now = new Date(), onlyOrders = null } = {}) {
  const filter = { status: "active", expiresAt: { $lte: now } };
  if (onlyOrders) filter.order = { $in: onlyOrders };

  const ids = (await StockReservation.distinct("order", filter)).slice(0, BATCH);
  const stats = { checked: ids.length, paid: 0, expired: 0, healed: 0, review: 0, skipped: 0, failed: 0 };

  for (const id of ids) {
    try {
      await sweepOrder(id, stats);
    } catch (err) {
      if (err.code === "ORDER_ILLEGAL_TRANSITION") {
        stats.skipped++; // another request changed the order first; the next run re-checks it
      } else {
        // Usually the gateway is unreachable. The order is untouched and retried next run.
        stats.failed++;
        console.error(`[sweep] Order ${id} failed:`, err.code || err.message);
      }
    }
  }
  return stats;
}

module.exports = { sweepOnce };