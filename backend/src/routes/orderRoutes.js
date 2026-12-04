
const express = require("express");
const protect = require("../middleware/auth");
const requireRole = require("../middleware/roles");
const validate = require("../middleware/validate");
const {
  checkoutSchema,
  updateStatusSchema,
} = require("../validators/orderValidators");
const orderController = require("../controllers/orderController");

const router = express.Router();

router.use(protect);

const admin = requireRole("admin");

/**
 * @swagger
 * tags:
 *   - name: Orders
 *     description: Customer checkout and order management
 */

/**
 * @swagger
 * /orders/admin/list:
 *   get:
 *     summary: List all customer orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Orders retrieved successfully
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 */
router.get("/admin/list", admin, orderController.adminList);

/**
 * @swagger
 * /orders/admin/{id}:
 *   get:
 *     summary: Get any order by ID (admin)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Order retrieved successfully
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Order not found
 */
router.get("/admin/:id", admin, orderController.adminGet);

/**
 * @swagger
 * /orders/{id}/status:
 *   patch:
 *     summary: Update order status (admin)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [processing, shipped, delivered, cancelled]
 *               note:
 *                 type: string
 *                 maxLength: 200
 *     responses:
 *       200:
 *         description: Order status updated
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       422:
 *         description: Invalid status or request data
 */
router.patch(
  "/:id/status",
  admin,
  validate(updateStatusSchema),
  orderController.adminUpdateStatus
);

/**
 * @swagger
 * /orders/admin/{id}/reconcile:
 *   post:
 *     summary: Reconcile an order payment (admin)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Payment reconciliation completed
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Order not found
 */
router.post("/admin/:id/reconcile", admin, orderController.adminReconcile);

/**
 * @swagger
 * /orders/admin/sweep:
 *   post:
 *     summary: Run the order expiry sweep (admin)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Expiry sweep completed
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 */
router.post("/admin/sweep", admin, orderController.adminSweep);

/**
 * @swagger
 * /orders:
 *   post:
 *     summary: Checkout and create an order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: header
 *         name: Idempotency-Key
 *         required: true
 *         description: Unique checkout key, 8 to 100 characters
 *         schema:
 *           type: string
 *           minLength: 8
 *           maxLength: 100
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - shipping
 *             properties:
 *               shipping:
 *                 type: object
 *                 required:
 *                   - fullName
 *                   - phone
 *                   - address
 *                   - city
 *                 properties:
 *                   fullName:
 *                     type: string
 *                     minLength: 2
 *                     maxLength: 100
 *                   phone:
 *                     type: string
 *                     minLength: 7
 *                     maxLength: 20
 *                     example: "+639171234567"
 *                   address:
 *                     type: string
 *                     minLength: 5
 *                     maxLength: 250
 *                   city:
 *                     type: string
 *                     minLength: 2
 *                     maxLength: 100
 *                   postalCode:
 *                     type: string
 *                     maxLength: 10
 *               couponCode:
 *                 type: string
 *                 maxLength: 30
 *     responses:
 *       201:
 *         description: New order created
 *       200:
 *         description: Existing idempotent checkout result returned
 *       401:
 *         description: Authentication required
 *       422:
 *         description: Invalid checkout data or missing Idempotency-Key
 */
router.post("/", validate(checkoutSchema), orderController.checkout);
router.post("/:id/pay", orderController.pay);
router.get("/:id/payment-status", orderController.paymentStatus);

/**
 * @swagger
 * /orders:
 *   get:
 *     summary: List the authenticated customer's orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Customer orders retrieved
 *       401:
 *         description: Authentication required
 */
router.get("/", orderController.listMine);

/**
 * @swagger
 * /orders/{id}:
 *   get:
 *     summary: Get one of the authenticated customer's orders
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Order retrieved successfully
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Order not found
 */
router.get("/:id", orderController.getMine);

/**
 * @swagger
 * /orders/{id}/cancel:
 *   post:
 *     summary: Cancel the authenticated customer's order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Order cancellation processed
 *       401:
 *         description: Authentication required
 *       404:
 *         description: Order not found
 */
router.post("/:id/cancel", orderController.cancel);

module.exports = router;
