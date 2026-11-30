require("dotenv").config();
require("../config/db");

const mongoose = require("mongoose");
const CourseList = require("../models/CourseList");
const Book = require("../models/Book");
const Cart = require("../models/Cart");
const service = require("../services/courseListService");
const bookService = require("../services/bookService");

let failed = 0;
function check(label, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}
async function errorCode(fn) {
  try {
    await fn();
    return null;
  } catch (e) {
    return e.code;
  }
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const userId = new mongoose.Types.ObjectId();
  const code = `TST${Date.now().toString().slice(-6)}`;
  const term = "Test Term";
  const bookIds = [];
  const listIds = [];

  const mk = async (title, extra = {}) => {
    const b = await Book.create({
      title,
      author: "Test Author",
      price: 10000,
      stock: 5,
      category: new mongoose.Types.ObjectId(),
      isActive: true,
      ...extra,
    });
    bookIds.push(b._id);
    return b;
  };
  const id = (b) => b._id.toString();

  try {
    const A = await mk("Test A", { price: 12000 });
    const B = await mk("Test B", { price: 8000, stock: 0 });
    const C = await mk("Test C inactive", { isActive: false });
    const D = await mk("Test D recommended", { price: 5000 });

    // Input rules
    check("repeated book is rejected", (await errorCode(() =>
      service.create({ courseCode: code, courseTitle: "T", term, items: [{ bookId: id(A) }, { bookId: id(A) }] }))) === "DUPLICATE_BOOK");
    check("unknown book is rejected", (await errorCode(() =>
      service.create({ courseCode: code, courseTitle: "T", term, items: [{ bookId: new mongoose.Types.ObjectId().toString() }] }))) === "BOOK_NOT_FOUND");

    // Drafts are hidden, and the publish rule holds
    const L = await service.create({
      courseCode: code,
      courseTitle: "Test Course",
      term,
      items: [
        { bookId: id(A), requirement: "required" },
        { bookId: id(B), requirement: "required" },
        { bookId: id(C), requirement: "required" },
        { bookId: id(D), requirement: "recommended" },
      ],
    });
    listIds.push(L._id);
    check("new list is a draft", L.isPublished === false);
    check("draft is hidden from the public", (await errorCode(() => service.getPublicView(id(L)))) === "COURSE_LIST_NOT_FOUND");
    check("inactive book blocks publishing", (await errorCode(() => service.publish(id(L)))) === "COURSE_LIST_NOT_PUBLISHABLE");

    const R = await service.create({
      courseCode: `${code}R`,
      courseTitle: "Recommended only",
      term,
      items: [{ bookId: id(D), requirement: "recommended" }],
    });
    listIds.push(R._id);
    check("list with no required book cannot be published", (await errorCode(() => service.publish(id(R)))) === "COURSE_LIST_NOT_PUBLISHABLE");

    // Fix the list and publish
    await service.update(id(L), {
      items: [
        { bookId: id(A), requirement: "required" },
        { bookId: id(B), requirement: "required" },
        { bookId: id(D), requirement: "recommended" },
      ],
    });
    const published = await service.publish(id(L));
    check("valid list publishes", published.isPublished === true && !!published.publishedAt);
    check("same course and term cannot repeat", (await errorCode(() =>
      service.create({ courseCode: code, courseTitle: "Again", term, items: [] }))) === "COURSE_LIST_EXISTS");

    // Live availability, looked up by (lowercase) course code
    const view = await service.getPublicView(code.toLowerCase());
    const status = (title) => view.items.find((i) => i.title === title).status;
    check("in-stock book is available", status("Test A") === "available");
    check("zero-stock book is out_of_stock", status("Test B") === "out_of_stock");
    check("summary counts only buyable required books", view.summary.requiredCount === 2 && view.summary.requiredAvailableCount === 1);
    check("required total comes from database prices", view.summary.requiredTotal === 12000);
    check("list is not complete while a required book is out", view.summary.complete === false);

    // Add to cart
    let r = await service.addToCart(id(L), userId, {});
    check("adds the available required book", r.added.length === 1 && r.added[0].title === "Test A");
    check("skips the out-of-stock book with a reason", r.skipped.some((s) => s.title === "Test B" && s.reason === "out_of_stock"));
    let cart = await Cart.findOne({ user: userId });
    check("cart has A once, no recommended book", cart.items.length === 1 && cart.items[0].quantity === 1);

    r = await service.addToCart(id(L), userId, {});
    check("repeat adds nothing new", r.added.length === 0 && r.skipped.some((s) => s.reason === "already_in_cart"));

    r = await service.addToCart(id(L), userId, { includeRecommended: true });
    check("includeRecommended adds the recommended book", r.added.length === 1 && r.added[0].title === "Test D recommended");

    await Book.updateOne({ _id: B._id }, { stock: 3 });
    r = await service.addToCart(id(L), userId, {});
    check("restocked book can now be added", r.added.length === 1 && r.added[0].title === "Test B");
    cart = await Cart.findOne({ user: userId });
    check("cart never holds duplicate books", cart.items.length === 3);

    // Published list keeps its rules
    check("edit that breaks the publish rule is rejected", (await errorCode(() =>
      service.update(id(L), { items: [{ bookId: id(D), requirement: "recommended" }] }))) === "COURSE_LIST_NOT_PUBLISHABLE");
    check("rejected edit leaves the list unchanged", (await CourseList.findById(L._id)).items.length === 3);

    
    // Referential integrity
   const deleteError = await errorCode(() => bookService.deleteBook(id(A)));

check("book in a list cannot be deleted", deleteError === "BOOK_IN_COURSE_LIST");

    // Unpublish hides it again
    await service.unpublish(id(L));
    check("unpublished list is hidden again", (await errorCode(() => service.getPublicView(code))) === "COURSE_LIST_NOT_FOUND");
  } finally {
    await CourseList.deleteMany({ _id: { $in: listIds } });
    await Book.deleteMany({ _id: { $in: bookIds } });
    await Cart.deleteMany({ user: userId });
    await mongoose.disconnect();
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});