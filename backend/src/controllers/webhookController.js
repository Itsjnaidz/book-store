
const webhookService = require("../services/webhookService");
const { getPaymentProvider } = require("../patterns/payment");

async function payment(req, res, next) {
  try {
    const provider = getPaymentProvider();

    let data;

    if (provider.name === "maya") {
      // Maya requires both signature and timestamp headers.
      const signatureHeader = req.get(
        "X-Maya-Webhook-Signature"
      );

      const timestampHeader = req.get(
        "X-Maya-Webhook-Timestamp"
      );

      data = await webhookService.handle(
        req.body,
        signatureHeader,
        timestampHeader
      );
    } else {
      // PayMongo and Mock retain their existing header and behavior.
      const signatureHeader = req.get(
        "Paymongo-Signature"
      );

      data = await webhookService.handle(
        req.body,
        signatureHeader
      );
    }

    res.status(200).json({
      success: true,
      data,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { payment };
