require("dotenv").config();
require("../config/db");

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Category = require("../models/Category");
const Book = require("../models/Book");
const Coupon = require("../models/Coupon");
const StockLog = require("../models/StockLog");
const { categories, books, coupons, users } = require("./seedData");

const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || "Admin12345";
const CUSTOMER_PASSWORD = process.env.SEED_CUSTOMER_PASSWORD || "Customer12345";

// Inserts only if no document with this key exists. Never overwrites.
async function insertIfMissing(Model, keyField, doc) {
  const { [keyField]: keyValue, ...rest } = doc;
  const result = await Model.updateOne(
    { [keyField]: keyValue },
    { $setOnInsert: rest },
    { upsert: true }
  );
  return result.upsertedCount === 1;
}

async function main() {
  if (process.env.NODE_ENV === "production" && !process.env.SEED_ADMIN_PASSWORD) {
    console.error("Refusing to seed in production with the default admin password.");
    console.error("Set SEED_ADMIN_PASSWORD (and SEED_CUSTOMER_PASSWORD) first.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  const report = {};
  const count = (name, created) => {
    report[name] = report[name] || { created: 0, existing: 0 };
    report[name][created ? "created" : "existing"]++;
  };

  // Categories
  for (const c of categories) {
    count("categories", await insertIfMissing(Category, "name", c));
  }
  const categoryIds = {};
  for (const c of await Category.find({ name: { $in: categories.map((c) => c.name) } })) {
    categoryIds[c.name] = c._id;
  }

  // Users
  const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const customerHash = await bcrypt.hash(CUSTOMER_PASSWORD, 10);
  for (const u of users) {
    count(
      "users",
      await insertIfMissing(User, "email", {
        ...u,
        password: u.role === "admin" ? adminHash : customerHash,
      })
    );
  }

  // Books (with an opening stock log entry for each new book)
  for (const b of books) {
    const doc = {
      isbn: b.isbn,
      title: b.title,
      author: b.author,
      description: `Course text for ${b.courseCode}.`,
      price: b.price * 100, // pesos to centavos
      stock: b.stock,
      category: categoryIds[b.category],
      isActive: true,
      isPreOrder: !!b.preOrder,
      courseCode: b.courseCode,
    };
    if (b.releaseDate) doc.releaseDate = new Date(b.releaseDate);

    const created = await insertIfMissing(Book, "isbn", doc);
    count("books", created);

    if (created && doc.stock > 0) {
      const book = await Book.findOne({ isbn: b.isbn });
      await StockLog.create({
        book: book._id,
        previousStock: 0,
        newStock: doc.stock,
        reason: "Seed: initial stock",
        actor: "seed",
      });
    }
  }

  // Coupons
  for (const c of coupons) {
    const doc = { isActive: true, ...c };
    if (c.expiresAt) doc.expiresAt = new Date(c.expiresAt);
    count("coupons", await insertIfMissing(Coupon, "code", doc));
  }

  console.log("\nSeed complete:");
  for (const [name, r] of Object.entries(report)) {
    console.log(`  ${name.padEnd(11)} created ${r.created}, already existed ${r.existing}`);
  }
  if (process.env.NODE_ENV !== "production") {
    console.log("\nDemo accounts:");
    console.log(`  admin     admin@campusbooks.test  /  ${ADMIN_PASSWORD}`);
    console.log(`  customer  maria@campusbooks.test  /  ${CUSTOMER_PASSWORD}`);
    console.log(`  customer  juan@campusbooks.test   /  ${CUSTOMER_PASSWORD}`);
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("Seed failed:", err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});