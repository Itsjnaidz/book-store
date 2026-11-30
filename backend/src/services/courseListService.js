const mongoose = require("mongoose");
const CourseList = require("../models/CourseList");
const Book = require("../models/Book");
const Cart = require("../models/Cart");
const AppError = require("../utils/AppError");

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

function notFound() {
  return new AppError(404, "COURSE_LIST_NOT_FOUND", "Course list not found");
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function mapDuplicate(err) {
  if (err.code === 11000) {
    return new AppError(409, "COURSE_LIST_EXISTS", "A list for this course and term already exists");
  }
  return err;
}

// ---------- Rules ----------

// Every book must exist and appear only once
async function normalizeItems(items = []) {
  const ids = items.map((i) => i.bookId);
  const repeated = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (repeated.length) {
    throw new AppError(422, "DUPLICATE_BOOK", "A book can appear only once in a list", {
      bookIds: [...new Set(repeated)],
    });
  }
  const found = await Book.find({ _id: { $in: ids } }).select("_id");
  const foundIds = new Set(found.map((b) => b._id.toString()));
  const missing = ids.filter((id) => !foundIds.has(id));
  if (missing.length) {
    throw new AppError(422, "BOOK_NOT_FOUND", "Some books do not exist", { bookIds: missing });
  }
  return items.map((i) => ({ book: i.bookId, requirement: i.requirement || "required" }));
}

// A published list needs one required book, and every book must be active
async function assertPublishable(items) {
  const problems = [];
  if (!items.some((i) => i.requirement === "required")) {
    problems.push({
      rule: "AT_LEAST_ONE_REQUIRED",
      message: "A published list needs at least one required book",
    });
  }
  const books = await Book.find({ _id: { $in: items.map((i) => i.book) } }).select("title isActive");
  for (const b of books) {
    if (!b.isActive) {
      problems.push({ rule: "BOOK_INACTIVE", bookId: b._id, message: `"${b.title}" is not active` });
    }
  }
  if (problems.length) {
    throw new AppError(409, "COURSE_LIST_NOT_PUBLISHABLE", "This list cannot be published", problems);
  }
}

// ---------- Views (availability is always computed from live book data) ----------

function itemStatus(book, now) {
  if (!book || !book.isActive) return "unavailable";
  if (book.stock < 1) return "out_of_stock";
  if (book.isPreOrder && book.releaseDate && book.releaseDate > now) return "pre_order";
  return "available";
}

function buildView(list) {
  const now = new Date();
  const items = list.items
    .filter((i) => i.book) // a deleted book never breaks the page
    .map((i) => ({
      bookId: i.book._id,
      title: i.book.title,
      author: i.book.author,
      price: i.book.price,
      stock: i.book.stock,
      releaseDate: i.book.releaseDate || null,
      requirement: i.requirement,
      status: itemStatus(i.book, now),
    }));

  const buyable = (i) => i.status === "available" || i.status === "pre_order";
  const required = items.filter((i) => i.requirement === "required");
  const requiredBuyable = required.filter(buyable);

  return {
    id: list._id,
    courseCode: list.courseCode,
    courseTitle: list.courseTitle,
    term: list.term,
    instructor: list.instructor || null,
    isPublished: list.isPublished,
    items,
    summary: {
      requiredCount: required.length,
      requiredAvailableCount: requiredBuyable.length,
      requiredTotal: requiredBuyable.reduce((sum, i) => sum + i.price, 0), // centavos, one copy each
      complete: required.length === requiredBuyable.length,
    },
  };
}

function summaryRow(list) {
  return {
    id: list._id,
    courseCode: list.courseCode,
    courseTitle: list.courseTitle,
    term: list.term,
    instructor: list.instructor || null,
    isPublished: list.isPublished,
    publishedAt: list.publishedAt || null,
    itemCount: list.items.length,
  };
}

// ---------- Lookups ----------

async function findById(id) {
  if (!OBJECT_ID.test(String(id))) throw notFound();
  const list = await CourseList.findById(id);
  if (!list) throw notFound();
  return list;
}

// idOrCode: a list ID, or a course code (the newest published list for that code)
async function findPublished(idOrCode) {
  const key = String(idOrCode).trim();
  const filter = OBJECT_ID.test(key) ? { _id: key } : { courseCode: key.toUpperCase() };
  const list = await CourseList.findOne({ ...filter, isPublished: true })
    .sort({ createdAt: -1 })
    .populate("items.book");
  if (!list) throw notFound();
  return list;
}

async function listLists(query, includeDrafts) {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 10, 1), 50);
  const filter = {};
  if (!includeDrafts) filter.isPublished = true;
  if (typeof query.term === "string" && query.term.trim()) filter.term = query.term.trim();
  if (typeof query.search === "string" && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), "i");
    filter.$or = [{ courseCode: regex }, { courseTitle: regex }];
  }
  const total = await CourseList.countDocuments(filter);
  const lists = await CourseList.find(filter)
    .sort({ courseCode: 1, term: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return { lists: lists.map(summaryRow), meta: { total, page, limit } };
}

async function getPublicView(idOrCode) {
  return buildView(await findPublished(idOrCode));
}

async function getAdminView(id) {
  await findById(id);
  const list = await CourseList.findById(id).populate("items.book");
  return buildView(list);
}

// ---------- Admin actions ----------

async function create(data) {
  const items = await normalizeItems(data.items);
  try {
    return await CourseList.create({ ...data, items });
  } catch (err) {
    throw mapDuplicate(err);
  }
}


async function update(id, data) {
  const list = await findById(id);

  if (list.isPublished) {
    throw new AppError(
      409,
      "COURSE_LIST_PUBLISHED",
      "Unpublish this course list before editing it."
    );
  }

  const { items, ...fields } = data;
  Object.assign(list, fields);

  if (items) {
    list.items = await normalizeItems(items);
  }

  try {
    await list.save();
  } catch (err) {
    throw mapDuplicate(err);
  }

  return list;
}


async function publish(id) {
  const list = await findById(id);
  await assertPublishable(list.items);
  list.isPublished = true;
  list.publishedAt = new Date();
  await list.save();
  return list;
}

async function unpublish(id) {
  const list = await findById(id);
  list.isPublished = false;
  await list.save();
  return list;
}

async function remove(id) {
  await findById(id);
  await CourseList.findByIdAndDelete(id);
}

// ---------- Customer action ----------

// Adds one copy of each required book (and recommended ones if asked).
// A book is added only if it has stock and is not already in the cart.
async function addToCart(idOrCode, userId, { includeRecommended = false } = {}) {
  const list = await findPublished(idOrCode);
  const wanted = list.items.filter((i) => i.requirement === "required" || includeRecommended);

  // Make sure the cart exists. Two requests racing here is harmless.
  try {
    await Cart.updateOne({ user: userId }, { $setOnInsert: { items: [] } }, { upsert: true });
  } catch (err) {
    if (err.code !== 11000) throw err;
  }

  const added = [];
  const skipped = [];
  for (const item of wanted) {
    const book = item.book;
    if (!book || !book.isActive) {
      skipped.push({ bookId: book ? book._id : null, title: book ? book.title : null, reason: "unavailable" });
      continue;
    }
    if (book.stock < 1) {
      skipped.push({ bookId: book._id, title: book.title, reason: "out_of_stock" });
      continue;
    }
    // Atomic: only pushes if the book is not already a cart line
    const result = await Cart.updateOne(
      { user: userId, "items.book": { $ne: book._id } },
      { $push: { items: { book: book._id, quantity: 1 } } }
    );
    if (result.modifiedCount === 1) {
      added.push({ bookId: book._id, title: book.title });
    } else {
      skipped.push({ bookId: book._id, title: book.title, reason: "already_in_cart" });
    }
  }

  return {
    list: { id: list._id, courseCode: list.courseCode, term: list.term },
    added,
    skipped,
  };
}

module.exports = {
  listLists,
  getPublicView,
  getAdminView,
  create,
  update,
  publish,
  unpublish,
  remove,
  addToCart,
};