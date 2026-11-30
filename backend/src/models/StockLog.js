const mongoose = require("mongoose");

const stockLogSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: "Book", required: true },
    previousStock: { type: Number, required: true },
    newStock: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    actor: { type: String, required: true }, // user id or "system"
  },
  { timestamps: true }
);

module.exports = mongoose.model("StockLog", stockLogSchema);