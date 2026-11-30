const mongoose = require("mongoose");

const stockReservationSchema = new mongoose.Schema(
  {
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: "Book", required: true },
    quantity: { type: Number, required: true, min: 1 },
    expiresAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ["active", "completed", "released"],
      default: "active",
    },
  },
  { timestamps: true }
);

stockReservationSchema.index({ order: 1 });
stockReservationSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model("StockReservation", stockReservationSchema);