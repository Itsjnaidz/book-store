const Coupon = require("../models/Coupon");
const Order = require("../models/Order");
const AppError = require("../utils/AppError");
const cartService = require("./cartService");

// Discount in centavos. Never more than the subtotal.
function calculateDiscount(coupon, subtotal) {
  let discount =
    coupon.type === "percentage"
      ? Math.round((subtotal * coupon.value) / 100)
      : coupon.value;
  return Math.min(discount, subtotal);
}

// Reused by checkout later. Throws 422 with a specific code if not usable.
async function validateAndPrice(rawCode, userId, subtotal) {
  const code = String(rawCode || "").trim().toUpperCase();
  const coupon = await Coupon.findOne({ code });

  if (!coupon) {
    throw new AppError(422, "COUPON_NOT_FOUND", "Coupon code does not exist");
  }
  if (!coupon.isActive) {
    throw new AppError(422, "COUPON_INACTIVE", "Coupon is not active");
  }
  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    throw new AppError(422, "COUPON_EXPIRED", "Coupon has expired");
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError(422, "COUPON_EXHAUSTED", "Coupon usage limit reached");
  }
  if (subtotal < coupon.minSpend) {
    throw new AppError(422, "COUPON_MIN_SPEND", "Minimum spend not reached", {
      minSpend: coupon.minSpend,
      subtotal,
    });
  }

  const usedByUser = await Order.countDocuments({
    user: userId,
    couponCode: coupon.code,
    status: { $nin: ["cancelled", "expired"] },
  });
  if (usedByUser >= coupon.perCustomerLimit) {
    throw new AppError(422, "COUPON_LIMIT_REACHED", "You already used this coupon");
  }

  return { coupon, discount: calculateDiscount(coupon, subtotal) };
}

// Customer preview against their current cart
async function previewForCart(userId, code) {
  const cart = await cartService.getCart(userId);
  if (cart.subtotal <= 0) {
    throw new AppError(422, "CART_EMPTY", "Your cart has no available items");
  }
  const { coupon, discount } = await validateAndPrice(code, userId, cart.subtotal);
  return {
    code: coupon.code,
    type: coupon.type,
    subtotal: cart.subtotal,
    discount,
    total: cart.subtotal - discount,
  };
}

// ---- Admin CRUD ----
async function listCoupons() {
  return Coupon.find().sort({ createdAt: -1 });
}

async function createCoupon(data) {
  return Coupon.create(data);
}

async function updateCoupon(id, data) {
  const coupon = await Coupon.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!coupon) throw new AppError(404, "COUPON_NOT_FOUND", "Coupon not found");
  return coupon;
}

async function deleteCoupon(id) {
  const coupon = await Coupon.findById(id);
  if (!coupon) throw new AppError(404, "COUPON_NOT_FOUND", "Coupon not found");

  const inOrder = await Order.exists({ couponCode: coupon.code });
  if (inOrder) {
    throw new AppError(
      409,
      "COUPON_IN_USE",
      "Coupon appears in orders. Deactivate it instead of deleting."
    );
  }
  await coupon.deleteOne();
}

module.exports = {
  calculateDiscount,
  validateAndPrice,
  previewForCart,
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
};