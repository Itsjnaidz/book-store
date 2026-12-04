const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Book = require("../models/Book");
const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const StockLog = require("../models/StockLog");
const StockReservation = require("../models/StockReservation");
const AppError = require("../utils/AppError");
const couponService = require("./couponService");
const preorderService = require("./preorderService");

const SHIPPING_FEE = 5000; // centavos (₱50.00 flat)
const RESERVATION_MINUTES = 30;

// Reads the cart and checks every line against the database
async function loadCartLines(userId) {
  const cart = await Cart.findOne({ user: userId }).populate("items.book");
  const lines = (cart ? cart.items : []).filter((i) => i.book);

  if (lines.length === 0) {
    throw new AppError(422, "CART_EMPTY", "Your cart is empty");
  }

  return lines.map((line) => {
    const book = line.book;
    if (!book.isActive) {
      throw new AppError(409, "BOOK_UNAVAILABLE", `"${book.title}" is no longer available`);
    }
    if (book.stock < line.quantity) {
      throw new AppError(409, "INSUFFICIENT_STOCK", `Not enough stock for "${book.title}"`, {
        title: book.title,
        available: book.stock,
        requested: line.quantity,
      });
    }
    // Price snapshot comes from the database, never from the client
    return {
      book: book._id,
      title: book.title,
      price: book.price,
      quantity: line.quantity,
    };
  });
}

// Atomic: the stock check and the decrement are ONE database operation
async function restoreStock(reserved) {
  for (const r of reserved) {
    await Book.updateOne({ _id: r.book }, { $inc: { stock: r.quantity } });
  }
}

async function reserveStock(items) {
  const reserved = [];
  for (const item of items) {
    const updated = await Book.findOneAndUpdate(
      { _id: item.book, isActive: true, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
      { returnDocument: "after" }
    );

    if (!updated) {
      await restoreStock(reserved); // undo what we already took
      throw new AppError(409, "INSUFFICIENT_STOCK", `Not enough stock for "${item.title}"`, {
        title: item.title,
      });
    }
    reserved.push({
      book: item.book,
      quantity: item.quantity,
      newStock: updated.stock,
    });
  }
  return reserved;
}

// Atomic usage-limit check: only increments if the limit is not reached
async function claimCoupon(coupon) {
  const result = await Coupon.updateOne(
    {
      _id: coupon._id,
      $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }],
    },
    { $inc: { usedCount: 1 } }
  );
  return result.modifiedCount === 1;
}

async function checkout(userId, { shipping, couponCode }, idempotencyKey) {
  // Same key again? Return the same order instead of creating a new one.
  const existing = await Order.findOne({ user: userId, idempotencyKey });
  if (existing) return { order: existing, created: false };

  const items = await loadCartLines(userId);
  const { hasPreOrder, fulfillAfter } = await preorderService.checkCheckout(userId, items);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  let coupon = null;
  let discount = 0;
  if (couponCode) {
    ({ coupon, discount } = await couponService.validateAndPrice(couponCode, userId, subtotal));
  }

  const shippingFee = SHIPPING_FEE;
  const total = subtotal - discount + shippingFee;

  const reserved = await reserveStock(items);
  const orderId = new mongoose.Types.ObjectId();
  let couponClaimed = false;

  try {
    if (coupon) {
      couponClaimed = await claimCoupon(coupon);
      if (!couponClaimed) {
        throw new AppError(422, "COUPON_EXHAUSTED", "Coupon usage limit reached");
      }
    }

    const expiresAt = new Date(Date.now() + RESERVATION_MINUTES * 60 * 1000);
    await StockReservation.insertMany(
      reserved.map((r) => ({
        order: orderId,
        book: r.book,
        quantity: r.quantity,
        expiresAt,
        status: "active",
      }))
    );

    const order = await Order.create({
      _id: orderId,
      user: userId,
      items,
      subtotal,
      discount,
      shippingFee,
      total,
      couponCode: coupon ? coupon.code : undefined,
      status: "pending_payment",
      statusHistory: [
        { status: "pending_payment", actor: userId.toString(), note: "Order created" },
      ],
      shipping,
      idempotencyKey,
      hasPreOrder,
      fulfillAfter,
    });

    // Non-critical bookkeeping: must never undo a successful order
    try {
      await StockLog.insertMany(
        reserved.map((r) => ({
          book: r.book,
          previousStock: r.newStock + r.quantity,
          newStock: r.newStock,
          reason: `Reserved for order ${orderId}`,
          actor: "system",
        }))
      );
      await Cart.updateOne({ user: userId }, { items: [] });
    } catch (e) {
      console.error("Post-checkout bookkeeping failed:", e);
    }

    return { order, created: true };
  } catch (err) {
    // Undo everything this attempt did
    await restoreStock(reserved);
    await StockReservation.deleteMany({ order: orderId });
    if (couponClaimed) {
      await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: -1 } });
    }

    // Two identical requests raced: the database unique index stopped the second
    if (err.code === 11000) {
      const duplicate = await Order.findOne({ user: userId, idempotencyKey });
      if (duplicate) return { order: duplicate, created: false };
    }
    throw err;
  }
}

module.exports = { checkout, restoreStock, SHIPPING_FEE, RESERVATION_MINUTES };