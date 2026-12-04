const Order = require("../models/Order");
const StockReservation = require("../models/StockReservation");
const AppError = require("../utils/AppError");
const orderService = require("./orderService");
const { getPaymentProvider } = require("../patterns/payment");

const PAID_STATES = ["paid", "processing", "shipped", "delivered"];

function returnUrls(orderId) {
  const base = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
  return {
    successUrl: `${base}/payment/success?orderId=${orderId}`,
    cancelUrl: `${base}/payment/cancelled?orderId=${orderId}`,
  };
}

// One safe, customer-facing summary. Never includes gateway details.
function paymentStatusOf(order) {
  if (PAID_STATES.includes(order.status)) return "paid";
  if (order.status === "pending_payment") {
    return order.amountMismatch ? "under_review" : "unpaid";
  }
  return order.status; // cancelled or expired
}

function summary(order, extra = {}) {
  return {
    orderId: order._id,
    orderStatus: order.status,
    paymentStatus: paymentStatusOf(order),
    total: order.total,
    paidAt: order.paidAt || null,
    ...extra,
  };
}

// Shared by the return endpoint, admin reconcile, and (Part 3) the webhook.
// payment: { amount, currency } exactly as the gateway reported them.
async function markPaid(order, payment, actor, note) {
  if (PAID_STATES.includes(order.status)) return order; // already paid: safe to repeat

  if (order.status !== "pending_payment") {
    // Money arrived for an order we already closed. Never reverse silently.
    console.error(
      `[payment] Order ${order._id} is ${order.status} but the gateway reports it paid ` +
        `(session ${order.paymentSessionId}). Needs manual review.`
    );
    return order;
  }

  if (payment.amount !== order.total || payment.currency !== "PHP") {
    console.error(
      `[payment] AMOUNT MISMATCH on order ${order._id}: expected PHP ${order.total}, ` +
        `gateway reported ${payment.currency} ${payment.amount}`
    );
    // Flag once. The filter stops repeated checks from adding duplicate history rows.
    await Order.updateOne(
      { _id: order._id, status: "pending_payment", amountMismatch: { $ne: true } },
      {
        $set: { amountMismatch: true },
        $push: {
          statusHistory: {
            status: "pending_payment",
            actor: "system",
            note: `Payment mismatch: expected PHP ${order.total}, gateway reported ${payment.currency} ${payment.amount}`,
            at: new Date(),
          },
        },
      }
    );
    return Order.findById(order._id);
  }

  // Atomic: only one caller can move the order from pending_payment to paid
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending_payment" },
    {
      $set: { status: "paid", paidAt: new Date() },
      $push: { statusHistory: { status: "paid", actor, note, at: new Date() } },
    },
    { returnDocument: "after" }
  );
  if (!updated) return Order.findById(order._id); // another request got there first

  // The stock stays taken; the reservation is now permanent
  await StockReservation.updateMany({ order: order._id, status: "active" }, { status: "completed" });
  return updated;
}

// Why a paid session blocks a new one
function blockedBySettled(order) {
  if (PAID_STATES.includes(order.status)) {
    return new AppError(409, "ORDER_ALREADY_PAID", "This order is already paid");
  }
  if (order.amountMismatch) {
    return new AppError(
      409,
      "PAYMENT_UNDER_REVIEW",
      "A payment was received but does not match the order total. Please contact the store."
    );
  }
  return new AppError(409, "ORDER_NOT_PAYABLE", `A ${order.status} order cannot be paid`);
}

// POST /orders/:id/pay
async function startPayment(orderId, userId) {
  const order = await orderService.getMyOrder(orderId, userId);

  if (PAID_STATES.includes(order.status)) throw blockedBySettled(order);
  if (order.status !== "pending_payment") {
    throw new AppError(409, "ORDER_NOT_PAYABLE", `A ${order.status} order cannot be paid`, {
      status: order.status,
    });
  }

  const provider = getPaymentProvider();

  // A retry must never create a second payment for an order that was already paid
    if (order.paymentSessionId) {
    let previous = await provider.retrieveSession(order.paymentSessionId);
    if (previous.status === "unpaid") {
      // The old link must stop working, then re-check in case a payment slipped in
      await orderService.expireGatewaySession(order.paymentSessionId);
      previous = await provider.retrieveSession(order.paymentSessionId);
    }
    if (previous.status === "paid") {
      const settled = await markPaid(order, previous, "system", "Payment found while starting a new session");
      throw blockedBySettled(settled);
    }
  }

  // The stock reservation is the order's time limit
  const active = await StockReservation.find({ order: order._id, status: "active" });
  const now = new Date();
  if (active.length === 0 || active.some((r) => r.expiresAt <= now)) {
    await orderService.closeUnpaidOrder(order, "expired", "system", "Reservation expired before payment");
    throw new AppError(409, "ORDER_EXPIRED", "This order expired. Please check out again.");
  }

  const session = await provider.createCheckoutSession(order, returnUrls(order._id));

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: "pending_payment" },
    { $set: { paymentSessionId: session.sessionId } },
    { returnDocument: "after" }
  );
  if (!updated) {
    throw new AppError(409, "ORDER_NOT_PAYABLE", "The order changed while starting payment");
  }

  return { orderId: updated._id, checkoutUrl: session.checkoutUrl };
}

// Asks the gateway what really happened, then updates the order if needed
async function reconcile(order, actor) {
  if (order.status !== "pending_payment" || !order.paymentSessionId) return order;

  const result = await getPaymentProvider().retrieveSession(order.paymentSessionId);

  if (result.status === "paid") {
    return markPaid(order, result, actor, "Payment verified with the gateway");
  }
  if (result.status === "expired") {
    try {
      return await orderService.closeUnpaidOrder(order, "expired", "system", "Payment session expired");
    } catch (err) {
      if (err.code === "ORDER_ILLEGAL_TRANSITION") return Order.findById(order._id);
      throw err;
    }
  }
  return order; // still unpaid
}

// GET /orders/:id/payment-status  (used by /payment/success and /payment/cancelled)
async function checkPaymentStatus(orderId, userId) {
  const order = await orderService.getMyOrder(orderId, userId);
  try {
    const fresh = await reconcile(order, userId.toString());
    return summary(fresh, { verified: true });
  } catch (err) {
    // Gateway trouble must not break the page: show what we know, say it is unverified
    if (err instanceof AppError && err.code.startsWith("PAYMENT_GATEWAY")) {
      return summary(order, { verified: false });
    }
    throw err;
  }
}

// POST /orders/admin/:id/reconcile  (recover an order whose webhook was missed)
async function adminReconcile(orderId, adminId) {
  const order = await orderService.getOrderAdmin(orderId);
  const fresh = await reconcile(order, adminId);
  return summary(fresh, { amountMismatch: !!fresh.amountMismatch });
}

module.exports = {
  startPayment,
  checkPaymentStatus,
  adminReconcile,
  reconcile,
  markPaid,
  paymentStatusOf,
  PAID_STATES,
};