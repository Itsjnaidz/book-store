const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Book = require("../models/Book");
const AppError = require("../utils/AppError");

function assertValidId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(422, "VALIDATION_ERROR", "Invalid book ID");
  }
}

// Turns a cart into a response with server-calculated totals
function buildCartView(cart) {
  const items = [];
  let subtotal = 0;
  let itemCount = 0;

  for (const item of cart ? cart.items : []) {
    const book = item.book;
    if (!book) continue; // book was deleted, skip it

    const available = book.isActive && book.stock >= item.quantity;
    const lineTotal = book.price * item.quantity;

    if (available) {
      subtotal += lineTotal;
      itemCount += item.quantity;
    }

    items.push({
      book: {
        id: book._id,
        title: book.title,
        author: book.author,
        price: book.price,
        imageUrl: book.imageUrl,
        stock: book.stock,
        isActive: book.isActive,
      },
      quantity: item.quantity,
      lineTotal,
      available,
    });
  }

  return { items, subtotal, itemCount };
}

async function getCart(userId) {
  const cart = await Cart.findOne({ user: userId }).populate("items.book");
  return buildCartView(cart);
}

async function addItem(userId, { bookId, quantity }) {
  const book = await Book.findById(bookId);
  if (!book || !book.isActive) {
    throw new AppError(404, "BOOK_NOT_FOUND", "Book not found");
  }

  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = new Cart({ user: userId, items: [] });

  const existing = cart.items.find((i) => i.book.toString() === bookId);
  const newQty = (existing ? existing.quantity : 0) + quantity;

  if (newQty > book.stock) {
    throw new AppError(409, "INSUFFICIENT_STOCK", `Only ${book.stock} in stock`, {
      available: book.stock,
    });
  }

  if (existing) existing.quantity = newQty;
  else cart.items.push({ book: book._id, quantity });

  await cart.save();
  return getCart(userId);
}

async function updateItem(userId, bookId, { quantity }) {
  assertValidId(bookId);

  const cart = await Cart.findOne({ user: userId });
  const item = cart && cart.items.find((i) => i.book.toString() === bookId);
  if (!item) throw new AppError(404, "CART_ITEM_NOT_FOUND", "Item is not in your cart");

  const book = await Book.findById(bookId);
  if (!book || !book.isActive) {
    throw new AppError(404, "BOOK_NOT_FOUND", "Book is no longer available");
  }
  if (quantity > book.stock) {
    throw new AppError(409, "INSUFFICIENT_STOCK", `Only ${book.stock} in stock`, {
      available: book.stock,
    });
  }

  item.quantity = quantity;
  await cart.save();
  return getCart(userId);
}

async function removeItem(userId, bookId) {
  assertValidId(bookId);

  const cart = await Cart.findOne({ user: userId });
  const before = cart ? cart.items.length : 0;
  if (!cart || !cart.items.some((i) => i.book.toString() === bookId)) {
    throw new AppError(404, "CART_ITEM_NOT_FOUND", "Item is not in your cart");
  }

  cart.items = cart.items.filter((i) => i.book.toString() !== bookId);
  await cart.save();
  return getCart(userId);
}

async function clearCart(userId) {
  await Cart.findOneAndUpdate({ user: userId }, { items: [] });
}

module.exports = { getCart, addItem, updateItem, removeItem, clearCart };