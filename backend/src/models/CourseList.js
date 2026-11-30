const mongoose = require("mongoose");

const courseListItemSchema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: "Book", required: true },
    requirement: { type: String, enum: ["required", "recommended"], default: "required" },
  },
  { _id: false }
);

const courseListSchema = new mongoose.Schema(
  {
    courseCode: { type: String, required: true, uppercase: true, trim: true, maxlength: 20 },
    courseTitle: { type: String, required: true, trim: true, maxlength: 150 },
    term: { type: String, required: true, trim: true, maxlength: 30 }, // e.g. "AY2026-27 1st Sem"
    instructor: { type: String, trim: true, maxlength: 100 },
    items: [courseListItemSchema],
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date },
  },
  { timestamps: true }
);

// One list per course per term
courseListSchema.index({ courseCode: 1, term: 1 }, { unique: true });
// Fast "is this book in any list?" check
courseListSchema.index({ "items.book": 1 });

module.exports = mongoose.model("CourseList", courseListSchema);