const checkoutService = require("../services/checkoutService");
const orderService = require("../services/orderService");
const AppError = require("../utils/AppError");
const paymentService = require("../services/paymentService");
const expiryService = require("../services/expiryService");

async function checkout(req, res, next) {
  try {
    const key = req.get("Idempotency-Key");
    if (!key || key.length < 8 || key.length > 100) {
      throw new AppError(
        422,
        "IDEMPOTENCY_KEY_REQUIRED",
        "Send an Idempotency-Key header (8-100 characters)"
      );
    }

    const { order, created } = await checkoutService.checkout(req.user._id, req.body, key);
    res.status(created ? 201 : 200).json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
}

async function listMine(req, res, next) {
  try {
    const { orders, meta } = await orderService.listOrders(req.query, req.user._id);
    res.status(200).json({ success: true, data: orders, meta });
  } catch (err) {
    next(err);
  }
}

async function getMine(req, res, next) {
  try {
    const data = await orderService.getMyOrder(req.params.id, req.user._id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function cancel(req, res, next) {
  try {
    const data = await orderService.cancelMyOrder(req.params.id, req.user._id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function adminList(req, res, next) {
  try {
    const { orders, meta } = await orderService.listOrders(req.query);
    res.status(200).json({ success: true, data: orders, meta });
  } catch (err) {
    next(err);
  }
}

async function adminGet(req, res, next) {
  try {
    const data = await orderService.getOrderAdmin(req.params.id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function adminUpdateStatus(req, res, next) {
  try {
    const data = await orderService.updateStatus(
      req.params.id,
      req.body,
      req.user._id.toString()
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function pay(req, res, next) {
  try {
    const data = await paymentService.startPayment(req.params.id, req.user._id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function paymentStatus(req, res, next) {
  try {
    const data = await paymentService.checkPaymentStatus(req.params.id, req.user._id);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function adminReconcile(req, res, next) {
  try {
    const data = await paymentService.adminReconcile(req.params.id, req.user._id.toString());
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function adminSweep(req, res, next) {
  try {
    const data = await expiryService.sweepOnce();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  checkout,
  listMine,
  getMine,
  cancel,
  adminList,
  adminGet,
  adminUpdateStatus,
  pay,
  paymentStatus,
  adminReconcile,
  adminSweep,
};