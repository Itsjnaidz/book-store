
const express = require("express");
const webhookController = require("../controllers/webhookController");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: Webhooks
 *     description: Payment gateway webhook notifications
 */

/**
 * @swagger
 * /webhooks/payment:
 *   post:
 *     summary: Receive payment gateway notifications
 *     description: >
 *       Receives payment gateway notifications. The request body is preserved
 *       as raw bytes so the webhook controller can verify the gateway signature.
 *     tags: [Webhooks]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: string
 *             format: binary
 *           description: Raw payment gateway request body
 *     responses:
 *       200:
 *         description: Webhook processed successfully
 *       400:
 *         description: Invalid webhook request or signature
 *       413:
 *         description: Webhook request exceeds the 1 MB limit
 */
router.post(
  "/payment",
  express.raw({ type: "*/*", limit: "1mb" }),
  webhookController.payment
);

module.exports = router;
