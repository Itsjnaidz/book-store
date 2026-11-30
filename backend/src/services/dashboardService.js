const mongoose = require("mongoose");
const Order = require("../models/Order");
const Book = require("../models/Book");
const StockLog = require("../models/StockLog");
const AppError = require("../utils/AppError");
const { PAID_STATES } = require("./paymentService");
const { ORDER_STATUSES } = require("../utils/orderStateMachine");

const DEFAULT_LOW_STOCK = 5;
const LOW_STOCK_LIST_SIZE = 20;

function parseThreshold(value) {
  if (value === undefined) return DEFAULT_LOW_STOCK;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 1000) {
    throw new AppError(422, "VALIDATION_ERROR", "threshold must be a whole number from 0 to 1000");
  }
  return n;
}

async function getDashboard(query = {}) {
  const threshold = parseThreshold(query.threshold);
  const lowStockFilter = { isActive: true, stock: { $lte: threshold } };

  const [paid, grouped, needsReview, lowStockCount, lowStock] = await Promise.all([
    Order.aggregate([
      { $match: { status: { $in: PAID_STATES } } },
      {
        $group: {
          _id: null,
          orders: { $sum: 1 },
          grossSales: { $sum: "$total" },
          discountsGiven: { $sum: "$discount" },
        },
      },
    ]),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    Order.countDocuments({ status: "pending_payment", amountMismatch: true }),
    Book.countDocuments(lowStockFilter),
    Book.find(lowStockFilter)
      .select("title author courseCode stock")
      .sort({ stock: 1, title: 1 })
      .limit(LOW_STOCK_LIST_SIZE),
  ]);

  // Every status appears, even with zero orders
  const byStatus = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0]));
  for (const row of grouped) byStatus[row._id] = row.count;

  const totals = paid[0] || { orders: 0, grossSales: 0, discountsGiven: 0 };

  return {
    currency: "PHP",
    unit: "centavos",
    sales: {
      paidOrders: totals.orders,
      grossSales: totals.grossSales,
      discountsGiven: totals.discountsGiven,
    },
    orders: {
      pending: byStatus.pending_payment,
      byStatus,
    },
    needsReview,
    inventory: {
      threshold,
      lowStockCount,
      lowStock,
    },
  };
}

async function listStockLogs(query = {}) {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit) || 20, 1), 100);
  const filter = {};
  if (query.book !== undefined) {
    if (typeof query.book !== "string" || !mongoose.isValidObjectId(query.book)) {
      throw new AppError(422, "VALIDATION_ERROR", "Invalid book ID");
    }
    filter.book = query.book;
  }
  const total = await StockLog.countDocuments(filter);
  const logs = await StockLog.find(filter)
    .populate("book", "title")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return { logs, meta: { total, page, limit } };
}

module.exports = { getDashboard, listStockLogs };