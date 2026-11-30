const cartService = require("../services/cartService");

async function get(req, res, next) {
  try {
    const data = await cartService.getCart(req.user._id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function addItem(req, res, next) {
  try {
    const data = await cartService.addItem(req.user._id, req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function updateItem(req, res, next) {
  try {
    const data = await cartService.updateItem(req.user._id, req.params.bookId, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function removeItem(req, res, next) {
  try {
    const data = await cartService.removeItem(req.user._id, req.params.bookId);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function clear(req, res, next) {
  try {
    await cartService.clearCart(req.user._id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { get, addItem, updateItem, removeItem, clear };