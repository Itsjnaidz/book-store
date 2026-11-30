require("dotenv").config();
require("../config/db");

const mongoose = require("mongoose");
const User = require("../models/User");
const Category = require("../models/Category");
const Book = require("../models/Book");
const Cart = require("../models/Cart");
const Order = require("../models/Order");
const StockLog = require("../models/StockLog");
const StockReservation = require("../models/StockReservation");
const bookService = require("../services/bookService");
const checkoutService = require("../services/checkoutService");
const orderService = require("../services/orderService");
const preorderService = require("../services/preorderService");

let failed = 0;
function check(name, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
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

const shipping = { fullName: "PO Tester", phone: "09171234567", address: "123 Main Street", city: "Iligan City" };
let keyCounter = 0;
const nextKey = () => `po-test-key-${Date.now()}-${keyCounter++}`;

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  const stamp = Date.now();
  const days = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);

  const user = await User.create({ name: "PO Test", email: `po-${stamp}@test.local`, password: "x" });
  const category = await Category.create({ name: `PO Test ${stamp}` });
  const bookIds = [];

  const setCart = (bookId, quantity) =>
    Cart.findOneAndUpdate({ user: user._id }, { items: [{ book: bookId, quantity }] }, { upsert: true });
  const stockOf = async (id) => (await Book.findById(id)).stock;

  try {
    // PO-1: release date rules
    const base = { title: `PO Book ${stamp}`, author: "Tester", price: 50000, stock: 5, category: category._id };
    check("pre-order without a date is rejected", (await errorCode(() =>
      bookService.createBook({ ...base, isPreOrder: true }, "system"))) === "PREORDER_DATE_REQUIRED");
    check("pre-order with a past date is rejected", (await errorCode(() =>
      bookService.createBook({ ...base, isPreOrder: true, releaseDate: days(-1) }, "system"))) === "PREORDER_DATE_IN_PAST");

    const release = days(30);
    const pre = await bookService.createBook({ ...base, isPreOrder: true, releaseDate: release }, "system");
    bookIds.push(pre._id);
    const released = await Book.create({ ...base, title: `Released ${stamp}`, isPreOrder: true, releaseDate: days(-5) });
    const normal = await Book.create({ ...base, title: `Normal ${stamp}` });
    bookIds.push(released._id, normal._id);

    check("editing the date of a pre-order to the past is rejected", (await errorCode(() =>
      bookService.updateBook(pre._id, { releaseDate: days(-2) }))) === "PREORDER_DATE_IN_PAST");

    // Public list
    const upcoming = await preorderService.listUpcoming();
    check("public list has the upcoming pre-order", upcoming.some((b) => b.title === pre.title));
    check("public list hides the released book", !upcoming.some((b) => b.title === released.title));

    // PO-3 / PO-4: checkout and limit
    await setCart(pre._id, 2);
    const first = (await checkoutService.checkout(user._id, { shipping }, nextKey())).order;
    check("order is flagged as pre-order", first.hasPreOrder === true);
    check("fulfillAfter is the release date", first.fulfillAfter.getTime() === release.getTime());
    check("stock was reserved from the allocation", (await stockOf(pre._id)) === 3);

    await setCart(pre._id, 1);
    check("third copy is rejected (limit 2)", (await errorCode(() =>
      checkoutService.checkout(user._id, { shipping }, nextKey()))) === "PREORDER_LIMIT_REACHED");
    check("rejected checkout does not touch stock", (await stockOf(pre._id)) === 3);

    // Admin report
    const rep = (await preorderService.report()).find((r) => r.title === pre.title);
    check("report shows 2 units and 3 copies left", rep && rep.unitsPreOrdered === 2 && rep.copiesLeft === 3);

    // Cancelled orders stop counting
    await orderService.cancelMyOrder(first._id.toString(), user._id);
    check("cancel returns the stock", (await stockOf(pre._id)) === 5);
    await setCart(pre._id, 2);
    const second = (await checkoutService.checkout(user._id, { shipping }, nextKey())).order;
    check("after cancel the customer can pre-order again", second.hasPreOrder === true);

    // PO-5: hold until release
    await Order.updateOne({ _id: second._id }, { status: "paid" }); // stands in for the payment webhook
    const adminId = "000000000000000000000001";
    check("paid pre-order cannot be processed before release", (await errorCode(() =>
      orderService.updateStatus(second._id.toString(), { status: "processing" }, adminId))) === "PREORDER_NOT_RELEASED");
    await Order.updateOne({ _id: second._id }, { fulfillAfter: days(-1) });
    const moved = await orderService.updateStatus(second._id.toString(), { status: "processing" }, adminId);
    check("after the release date it can be processed", moved.status === "processing");

    // Normal book is not affected
    await setCart(normal._id, 1);
    const plain = (await checkoutService.checkout(user._id, { shipping }, nextKey())).order;
    check("normal book order is not a pre-order", plain.hasPreOrder === false && !plain.fulfillAfter);
  } finally {
    const orders = await Order.find({ user: user._id }).select("_id");
    await StockReservation.deleteMany({ order: { $in: orders.map((o) => o._id) } });
    await Order.deleteMany({ user: user._id });
    await StockLog.deleteMany({ book: { $in: bookIds } });
    await Cart.deleteMany({ user: user._id });
    await Book.deleteMany({ _id: { $in: bookIds } });
    await Category.deleteOne({ _id: category._id });
    await User.deleteOne({ _id: user._id });
    await mongoose.disconnect();
  }

  console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});