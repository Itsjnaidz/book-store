const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: "Book", required: true },
    title: { type: String, required: true }, // snapshot at purchase time
    price: { type: Number, required: true }, // centavos, snapshot
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    actor: { type: String, required: true }, // user id, "system", or "webhook"
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    items: [orderItemSchema],

    subtotal: { type: Number, required: true }, // all money in centavos
    discount: { type: Number, default: 0 },
    shippingFee: { type: Number, default: 0 },
    total: { type: Number, required: true },
    couponCode: { type: String },

    status: {
      type: String,
      enum: [
        "pending_payment",
        "paid",
        "processing",
        "shipped",
        "delivered",
        "cancelled",
        "expired",
      ],
      default: "pending_payment",
    },
    statusHistory: [statusHistorySchema],

    shipping: {
      fullName: { type: String, required: true },
      phone: { type: String, required: true },
      address: { type: String, required: true },
      city: { type: String, required: true },
      postalCode: { type: String, default: "" },
    },

    idempotencyKey: { type: String },
    paymentSessionId: { type: String },
    amountMismatch: { type: Boolean, default: false },
    paidAt: { type: Date },
        hasPreOrder: { type: Boolean, default: false },
    fulfillAfter: { type: Date }, // latest release date among pre-order items
  },
  { timestamps: true }
);

// One order per (user + idempotency key)
orderSchema.index(
  { user: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } }
);

// Each gateway session belongs to only one order
orderSchema.index(
  { paymentSessionId: 1 },
  { unique: true, partialFilterExpression: { paymentSessionId: { $type: "string" } } }
);

module.exports = mongoose.model("Order", orderSchema);