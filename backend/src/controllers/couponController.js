const couponService = require("../services/couponService");

async function validateCode(req, res, next) {
  try {
    const data = await couponService.previewForCart(req.user._id, req.body.code);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const data = await couponService.listCoupons();
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const data = await couponService.createCoupon(req.body);
    res.status(201).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const data = await couponService.updateCoupon(req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await couponService.deleteCoupon(req.params.id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

module.exports = { validateCode, list, create, update, remove };