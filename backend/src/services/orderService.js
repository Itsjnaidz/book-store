const { getPaymentProvider } = require("../patterns/payment");
const mongoose = require("mongoose");
const Order = require("../models/Order");
const Book = require("../models/Book");
const Coupon = require("../models/Coupon");
const StockLog = require("../models/StockLog");
const StockReservation = require("../models/StockReservation");
const AppError = require("../utils/AppError");
const { ORDER_STATUSES, allowedNext, canTransition } = require("../utils/orderStateMachine");

function notFound() {
  return new AppError(404, "ORDER_NOT_FOUND", "Order not found");
}

function illegalTransition(from, to) {
  return new AppError(409, "ORDER_ILLEGAL_TRANSITION", `Cannot change order from ${from} to ${to}`, {
    from,
    to,
    allowed: allowedNext(from),
  });
}

// Atomic: only changes the order if it is still in the "from" status
async function transition(orderId, from, to, actor, note = "") {
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: from },
    {
      $set: { status: to },
      $push: { statusHistory: { status: to, actor, note, at: new Date() } },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw illegalTransition(from, to);
  return updated;
}

// Gives reserved stock back. Each reservation is released only once.
async function releaseReservations(orderId, reason) {
  const reservations = await StockReservation.find({ order: orderId, status: "active" });
  for (const r of reservations) {
    const claimed = await StockReservation.findOneAndUpdate(
      { _id: r._id, status: "active" },
      { status: "released" }
    );
    if (!claimed) continue; // someone else already released it

    const book = await Book.findByIdAndUpdate(
      r.book,
      { $inc: { stock: r.quantity } },
      { returnDocument: "after" }
    );
    if (book) {
      await StockLog.create({
        book: book._id,
        previousStock: book.stock - r.quantity,
        newStock: book.stock,
        reason,
        actor: "system",
      });
    }
  }
}

async function releaseCoupon(couponCode) {
  if (!couponCode) return;
  await Coupon.updateOne({ code: couponCode, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
}

// Best effort: a closed order must not stay payable at the gateway
async function expireGatewaySession(sessionId) {
  if (!sessionId) return;
  try {
    await getPaymentProvider().expireSession(sessionId);
  } catch (err) {
    console.error(`[payment] Could not expire gateway session ${sessionId}:`, err.code || err.message);
  }
}

// Shared by cancel now, and by payment failure / expiry later
async function closeUnpaidOrder(order, toStatus, actor, note) {
  const updated = await transition(order._id, "pending_payment", toStatus, actor, note);
  await releaseReservations(order._id, `Order ${updated._id} ${toStatus}: stock released`);
  await releaseCoupon(order.couponCode);
  await expireGatewaySession(order.paymentSessionId);
  return updated;
}
function buildFilter(query, userId) {
  const filter = {};
  if (userId) filter.user = userId;

  if (query.status !== undefined) {
    if (typeof query.status !== "string" || !ORDER_STATUSES.includes(query.status)) {
      throw new AppError(422, "VALIDATION_ERROR", "Invalid status filter", {
        allowed: ORDER_STATUSES,
      });
    }
    filter.status = query.status;
  }

  const range = {};
  for (const key of ["from", "to"]) {
    if (query[key] === undefined) continue;
    const date = new Date(query[key]);
    if (typeof query[key] !== "string" || isNaN(date.getTime())) {
      throw new AppError(422, "VALIDATION_ERROR", `Invalid "${key}" date`);
    }
    // "to=2026-11-30" should include the whole day
    if (key === "to" && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
      date.setUTCHours(23, 59, 59, 999);
    }
    range[key === "from" ? "$gte" : "$lte"] = date;
  }
  if (Object.keys(range).length) filter.createdAt = range;

  return filter;
}

async function listOrders(query, userId = null) {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 10, 1), 50);
  const filter = buildFilter(query, userId);

  const total = await Order.countDocuments(filter);
  let q = Order.find(filter)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  if (!userId) q = q.populate("user", "name email"); // admin view

  const orders = await q;
  return { orders, meta: { total, page, limit } };
}

// Customers only ever see their own orders (404 for anyone else's)
async function getMyOrder(id, userId) {
  if (!mongoose.isValidObjectId(id)) throw notFound();
  const order = await Order.findOne({ _id: id, user: userId });
  if (!order) throw notFound();
  return order;
}

async function getOrderAdmin(id) {
  if (!mongoose.isValidObjectId(id)) throw notFound();
  const order = await Order.findById(id).populate("user", "name email");
  if (!order) throw notFound();
  return order;
}

async function cancelMyOrder(id, userId) {
  const order = await getMyOrder(id, userId);
  if (order.status !== "pending_payment") {
    throw new AppError(
      409,
      "ORDER_NOT_CANCELLABLE",
      `A ${order.status} order cannot be cancelled`,
      { status: order.status }
    );
  }
  return closeUnpaidOrder(order, "cancelled", userId.toString(), "Cancelled by customer");
}

async function updateStatus(id, { status, note }, adminId) {
  if (!mongoose.isValidObjectId(id)) throw notFound();
  const order = await Order.findById(id);
  if (!order) throw notFound();

  // Pre-order rule: block processing before the release date
  if (
    status === "processing" &&
    order.fulfillAfter &&
    order.fulfillAfter > new Date()
  ) {
    throw new AppError(
      409,
      "PREORDER_NOT_RELEASED",
      "This order contains a pre-order book that has not been released yet",
      { releaseDate: order.fulfillAfter }
    );
  }

  if (!canTransition(order.status, status)) {
    throw illegalTransition(order.status, status);
  }

  if (status === "cancelled") {
    return closeUnpaidOrder(order, "cancelled", adminId, note || "Cancelled by admin");
  }

  return transition(order._id, order.status, status, adminId, note || "");
}

module.exports = {
  listOrders,
  getMyOrder,
  getOrderAdmin,
  cancelMyOrder,
  updateStatus,
  closeUnpaidOrder,
  transition,
  releaseReservations,
  expireGatewaySession,
};