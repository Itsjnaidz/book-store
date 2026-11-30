
const express = require("express");
const protect = require("../middleware/auth");
const validate = require("../middleware/validate");
const {
  addItemSchema,
  updateItemSchema,
} = require("../validators/cartValidators");
const cartController = require("../controllers/cartController");

const router = express.Router();

// Every cart route requires an authenticated user.
router.use(protect);

/**
 * @swagger
 * tags:
 *   name: Cart
 *   description: Shopping cart operations
 */

/**
 * @swagger
 * /cart:
 *   get:
 *     summary: Get the user's cart
 *     description: Retrieves the authenticated user's shopping cart.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Cart retrieved successfully.
 *       401:
 *         description: Authentication required.
 */
router.get("/", cartController.get);

/**
 * @swagger
 * /cart/items:
 *   post:
 *     summary: Add a book to the cart
 *     description: Adds a book to the authenticated user's shopping cart.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - bookId
 *             properties:
 *               bookId:
 *                 type: string
 *                 pattern: '^[0-9a-fA-F]{24}$'
 *                 example: "674a1b2c3d4e5f6789012345"
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 99
 *                 default: 1
 *                 example: 2
 *     responses:
 *       201:
 *         description: Book added to cart successfully.
 *       401:
 *         description: Authentication required.
 *       422:
 *         description: Validation failed.
 */
router.post("/items", validate(addItemSchema), cartController.addItem);

/**
 * @swagger
 * /cart/items/{bookId}:
 *   patch:
 *     summary: Update cart item quantity
 *     description: Updates the quantity of a book in the authenticated user's cart.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookId
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[0-9a-fA-F]{24}$'
 *         description: MongoDB ID of the book.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - quantity
 *             properties:
 *               quantity:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 99
 *                 example: 3
 *     responses:
 *       200:
 *         description: Cart item updated successfully.
 *       401:
 *         description: Authentication required.
 *       422:
 *         description: Validation failed.
 */
router.patch(
  "/items/:bookId",
  validate(updateItemSchema),
  cartController.updateItem
);

/**
 * @swagger
 * /cart/items/{bookId}:
 *   delete:
 *     summary: Remove an item from the cart
 *     description: Removes a book from the authenticated user's cart.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: bookId
 *         required: true
 *         schema:
 *           type: string
 *           pattern: '^[0-9a-fA-F]{24}$'
 *         description: MongoDB ID of the book.
 *     responses:
 *       200:
 *         description: Cart item removed successfully.
 *       401:
 *         description: Authentication required.
 */
router.delete("/items/:bookId", cartController.removeItem);

/**
 * @swagger
 * /cart:
 *   delete:
 *     summary: Clear the shopping cart
 *     description: Removes all items from the authenticated user's cart.
 *     tags: [Cart]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       204:
 *         description: Cart cleared successfully. No response body.
 *       401:
 *         description: Authentication required.
 */
router.delete("/", cartController.clear);

module.exports = router;
