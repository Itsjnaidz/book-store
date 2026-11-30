const mongoose = require("mongoose");

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    author: { type: String, required: true, trim: true, maxlength: 150 },
    isbn: { type: String, trim: true },
    description: { type: String, default: "", maxlength: 2000 },
    price: { type: Number, required: true, min: 0 }, // centavos
    stock: { type: Number, required: true, min: 0, default: 0 },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: true,
    },
    imageUrl: { type: String, default: "" },
    isActive: { type: Boolean, default: true },

    // Campus bookstore features (used later)
    isPreOrder: { type: Boolean, default: false },
    releaseDate: { type: Date },
    courseCode: { type: String, trim: true, uppercase: true },
  },
  { timestamps: true }
);

bookSchema.index({ title: "text", author: "text" });
bookSchema.index({ category: 1 });
bookSchema.index({ courseCode: 1 });

module.exports = mongoose.model("Book", bookSchema);