const mongoose = require("mongoose");

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ["percentage", "fixed"], required: true },
    value: { type: Number, required: true, min: 1 }, // percent (1-100) or centavos
    minSpend: { type: Number, default: 0, min: 0 }, // centavos
    expiresAt: { type: Date },
    usageLimit: { type: Number, default: null }, // total uses, null = unlimited
    perCustomerLimit: { type: Number, default: 1 },
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Coupon", couponSchema);