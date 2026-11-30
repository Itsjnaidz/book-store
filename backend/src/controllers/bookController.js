const bookService = require("../services/bookService");
const preorderService = require("../services/preorderService");

async function list(req, res, next) {
  try {
    const { books, meta } = await bookService.listBooks(req.query, false);
    res.status(200).json({ success: true, data: books, meta });
  } catch (err) {
    next(err);
  }
}

async function adminList(req, res, next) {
  try {
    const { books, meta } = await bookService.listBooks(req.query, true);
    res.status(200).json({ success: true, data: books, meta });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const data = await bookService.getActiveBook(req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const data = await bookService.createBook(req.body, req.user._id.toString());
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const data = await bookService.updateBook(req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function adjustStock(req, res, next) {
  try {
    const data = await bookService.adjustStock(
      req.params.id,
      req.body,
      req.user._id.toString()
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await bookService.deleteBook(req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

async function preOrders(req, res, next) {
  try {
    const data = await preorderService.listUpcoming();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function preOrderReport(req, res, next) {
  try {
    const data = await preorderService.report();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, adminList, getOne, create, update, adjustStock, remove, preOrders, preOrderReport };