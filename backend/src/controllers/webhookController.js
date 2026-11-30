const webhookService = require("../services/webhookService");

async function payment(req, res, next) {
  try {
    // PayMongo sends "Paymongo-Signature". The mock provider uses the same header.
    const data = await webhookService.handle(req.body, req.get("Paymongo-Signature"));
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

module.exports = { payment };