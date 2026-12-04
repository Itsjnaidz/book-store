const mongoose = require("mongoose");
const Book = require("../models/Book");
const Category = require("../models/Category");
const Order = require("../models/Order");
const StockLog = require("../models/StockLog");
const AppError = require("../utils/AppError");
const CourseList = require("../models/CourseList");

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
};

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function listBooks(query, includeInactive = false) {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 10, 1), 50);

  const filter = {};
  if (!includeInactive) filter.isActive = true;

  if (typeof query.search === "string" && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ title: regex }, { author: regex }];
  }

  if (typeof query.category === "string" && query.category) {
    if (!mongoose.isValidObjectId(query.category)) {
      throw new AppError(422, "VALIDATION_ERROR", "Invalid category ID");
    }
    filter.category = query.category;
  }

  if (typeof query.courseCode === "string" && query.courseCode) {
    filter.courseCode = query.courseCode.toUpperCase();
  }

  const min = parseInt(query.minPrice);
  const max = parseInt(query.maxPrice);
  if (!isNaN(min) || !isNaN(max)) {
    filter.price = {};
    if (!isNaN(min)) filter.price.$gte = min;
    if (!isNaN(max)) filter.price.$lte = max;
  }

  const sort = SORTS[query.sort] || SORTS.newest;

  const total = await Book.countDocuments(filter);
  const books = await Book.find(filter)
    .populate("category", "name")
    .sort(sort)
    .skip((page - 1) * limit)
    .limit(limit);

  return { books, meta: { total, page, limit } };
}

async function getActiveBook(id) {
  const book = await Book.findById(id).populate("category", "name");
  if (!book || !book.isActive) {
    throw new AppError(404, "BOOK_NOT_FOUND", "Book not found");
  }
  return book;
}

// Rule: a pre-order book needs a release date in the future
function assertPreOrderRules({ isPreOrder, releaseDate }) {
  if (!isPreOrder) return;
  if (!releaseDate) {
    throw new AppError(422, "PREORDER_DATE_REQUIRED", "A pre-order book needs a release date");
  }
  if (new Date(releaseDate) <= new Date()) {
    throw new AppError(422, "PREORDER_DATE_IN_PAST", "The release date of a pre-order must be in the future");
  }
}

async function createBook(data, actorId) {
  assertPreOrderRules(data);
  const category = await Category.findById(data.category);
  if (!category) {
    throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found");
  }

  const book = await Book.create(data);

  if (book.stock > 0) {
    await StockLog.create({
      book: book._id,
      previousStock: 0,
      newStock: book.stock,
      reason: "Initial stock",
      actor: actorId,
    });
  }
  return book;
}

async function updateBook(id, data) {
  if (data.category) {
    const category = await Category.findById(data.category);
    if (!category) {
      throw new AppError(404, "CATEGORY_NOT_FOUND", "Category not found");
    }
  }

  if ("isPreOrder" in data || "releaseDate" in data) {
    const current = await Book.findById(id);
    if (!current) throw new AppError(404, "BOOK_NOT_FOUND", "Book not found");
    assertPreOrderRules({
      isPreOrder: data.isPreOrder !== undefined ? data.isPreOrder : current.isPreOrder,
      releaseDate: data.releaseDate !== undefined ? data.releaseDate : current.releaseDate,
    });
  }

  const book = await Book.findByIdAndUpdate(id, data, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!book) throw new AppError(404, "BOOK_NOT_FOUND", "Book not found");
  return book;
}

async function adjustStock(id, { newStock, reason }, actorId) {
  const book = await Book.findById(id);
  if (!book) throw new AppError(404, "BOOK_NOT_FOUND", "Book not found");

  const previousStock = book.stock;
  book.stock = newStock;
  await book.save();

  await StockLog.create({
    book: book._id,
    previousStock,
    newStock,
    reason,
    actor: actorId,
  });
  return book;
}

async function deleteBook(id) {
  const inOrder = await Order.exists({ "items.book": id });

  if (inOrder) {
    throw new AppError(
      409,
      "BOOK_IN_ORDER",
      "Book appears in orders. Deactivate it instead of deleting."
    );
  }

  const inList = await CourseList.exists({ "items.book": id });

  if (inList) {
    throw new AppError(
      409,
      "BOOK_IN_COURSE_LIST",
      "Book is part of a course list. Remove it from the list first, or deactivate it instead."
    );
  }

  const book = await Book.findByIdAndDelete(id);

  if (!book) {
    throw new AppError(404, "BOOK_NOT_FOUND", "Book not found");
  }
}

module.exports = {
  listBooks,
  getActiveBook,
  createBook,
  updateBook,
  adjustStock,
  deleteBook,
};