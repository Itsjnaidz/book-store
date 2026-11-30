
const express = require("express");
const protect = require("../middleware/auth");
const validate = require("../middleware/validate");
const { discoverSchema } = require("../validators/aiValidators");
const aiController = require("../controllers/aiController");
const aiRateLimit = require("../middleware/aiRateLimit");

const router = express.Router();

/**
 * @swagger
 * tags:
 *   - name: AI Discovery
 *     description: AI-assisted book discovery
 */

/**
 * @swagger
 * /ai/discover:
 *   post:
 *     summary: Discover books using an AI-generated recommendation query
 *     description: Requires authentication and is protected by AI rate limiting.
 *     tags: [AI Discovery]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - query
 *             properties:
 *               query:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 300
 *                 example: "I need beginner-friendly books for learning web development."
 *     responses:
 *       200:
 *         description: Book discovery results returned
 *       401:
 *         description: Authentication required
 *       422:
 *         description: Invalid discovery query
 *       429:
 *         description: AI request rate limit exceeded
 */
router.post(
  "/discover",
  protect,
  aiRateLimit,
  validate(discoverSchema),
  aiController.discover
);

module.exports = router;
