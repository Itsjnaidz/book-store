const mongoose = require("mongoose");
const Book = require("../models/Book");
const Order = require("../models/Order");
const AppError = require("../utils/AppError");

const MAX_PER_CUSTOMER = 2;

// A book is a pre-order only until its release date
function isPreOrderActive(book, now = new Date()) {
  return Boolean(book && book.isPreOrder && book.releaseDate && book.releaseDate > now);
}

// Copies of this book the customer already has in orders that still count
async function unitsAlreadyOrdered(userId, bookId) {
  const user = new mongoose.Types.ObjectId(userId);
  const book = new mongoose.Types.ObjectId(bookId);
  const rows = await Order.aggregate([
    { $match: { user, status: { $nin: ["cancelled", "expired"] }, "items.book": book } },
    { $unwind: "$items" },
    { $match: { "items.book": book } },
    { $group: { _id: null, units: { $sum: "$items.quantity" } } },
  ]);
  return rows.length ? rows[0].units : 0;
}

// Called by checkout before stock is reserved. Throws if a rule is broken,
// otherwise says whether the order contains a pre-order and when it can ship.
async function checkCheckout(userId, items) {
  const now = new Date();
  const books = await Book.find({
    _id: { $in: items.map((i) => i.book) },
    isPreOrder: true,
  });

  let fulfillAfter = null;
  for (const book of books) {
    if (!isPreOrderActive(book, now)) continue;

    const line = items.find((i) => i.book.toString() === book._id.toString());
    const already = await unitsAlreadyOrdered(userId, book._id);
    if (already + line.quantity > MAX_PER_CUSTOMER) {
      throw new AppError(
        409,
        "PREORDER_LIMIT_REACHED",
        `You can pre-order at most ${MAX_PER_CUSTOMER} copies of "${book.title}"`,
        { title: book.title, limit: MAX_PER_CUSTOMER, alreadyOrdered: already, requested: line.quantity }
      );
    }
    if (!fulfillAfter || book.releaseDate > fulfillAfter) fulfillAfter = book.releaseDate;
  }

  return { hasPreOrder: fulfillAfter !== null, fulfillAfter };
}

// Public: upcoming pre-order books only (never inactive or already released)
async function listUpcoming() {
  const books = await Book.find({
    isActive: true,
    isPreOrder: true,
    releaseDate: { $gt: new Date() },
  })
    .populate("category", "name")
    .sort({ releaseDate: 1 });

  return books.map((b) => ({
    id: b._id,
    title: b.title,
    author: b.author,
    price: b.price,
    category: b.category,
    releaseDate: b.releaseDate,
    copiesLeft: b.stock,
    maxPerCustomer: MAX_PER_CUSTOMER,
  }));
}

// Admin: how much of each pre-order allocation is taken
async function report() {
  const books = await Book.find({ isPreOrder: true, releaseDate: { $gt: new Date() } }).sort({
    releaseDate: 1,
  });

  const rows = await Order.aggregate([
    { $match: { status: { $nin: ["cancelled", "expired"] }, "items.book": { $in: books.map((b) => b._id) } } },
    { $unwind: "$items" },
    { $match: { "items.book": { $in: books.map((b) => b._id) } } },
    {
      $group: {
        _id: "$items.book",
        units: { $sum: "$items.quantity" },
        orders: { $sum: 1 },
        revenue: { $sum: { $multiply: ["$items.price", "$items.quantity"] } },
      },
    },
  ]);
  const byBook = new Map(rows.map((r) => [r._id.toString(), r]));

  return books.map((b) => {
    const r = byBook.get(b._id.toString());
    return {
      id: b._id,
      title: b.title,
      releaseDate: b.releaseDate,
      copiesLeft: b.stock,
      unitsPreOrdered: r ? r.units : 0,
      orders: r ? r.orders : 0,
      revenue: r ? r.revenue : 0, // centavos
    };
  });
}

module.exports = { MAX_PER_CUSTOMER, isPreOrderActive, checkCheckout, listUpcoming, report };