
const express = require("express");
const protect = require("../middleware/auth");
const requireRole = require("../middleware/roles");
const validate = require("../middleware/validate");
const {
  createCouponSchema,
  updateCouponSchema,
  validateCouponSchema,
} = require("../validators/couponValidators");
const couponController = require("../controllers/couponController");

const router = express.Router();

const admin = [protect, requireRole("admin")];

/**
 * @swagger
 * tags:
 *   name: Coupons
 *   description: Coupon management and validation
 */

/**
 * @swagger
 * /coupons/validate:
 *   post:
 *     summary: Validate a coupon
 *     description: Previews a coupon against the authenticated user's cart.
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *             properties:
 *               code:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 30
 *                 example: "SAVE20"
 *     responses:
 *       200:
 *         description: Coupon validation completed successfully.
 *       401:
 *         description: Authentication required.
 *       422:
 *         description: Validation failed.
 */
router.post(
  "/validate",
  protect,
  validate(validateCouponSchema),
  couponController.validateCode
);

/**
 * @swagger
 * /coupons:
 *   get:
 *     summary: Get all coupons
 *     description: Retrieves all coupons. Admin access is required.
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Coupons retrieved successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 */
router.get("/", ...admin, couponController.list);

/**
 * @swagger
 * /coupons:
 *   post:
 *     summary: Create a coupon
 *     description: Creates a new coupon. Admin access is required.
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *               - type
 *               - value
 *             properties:
 *               code:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 30
 *                 pattern: '^[A-Z0-9_-]+$'
 *                 example: "SAVE20"
 *               type:
 *                 type: string
 *                 enum: [percentage, fixed]
 *                 example: percentage
 *               value:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 example: 20
 *               minSpend:
 *                 type: integer
 *                 minimum: 0
 *                 example: 500
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *                 example: "2027-12-31T23:59:59.000Z"
 *               usageLimit:
 *                 type: integer
 *                 minimum: 1
 *                 nullable: true
 *                 example: 100
 *               perCustomerLimit:
 *                 type: integer
 *                 minimum: 1
 *                 example: 2
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       201:
 *         description: Coupon created successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       422:
 *         description: Validation failed.
 */
router.post(
  "/",
  ...admin,
  validate(createCouponSchema),
  couponController.create
);

/**
 * @swagger
 * /coupons/{id}:
 *   patch:
 *     summary: Update a coupon
 *     description: Updates an existing coupon. Admin access is required.
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Coupon ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               code:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 30
 *                 pattern: '^[A-Z0-9_-]+$'
 *                 example: "SAVE30"
 *               type:
 *                 type: string
 *                 enum: [percentage, fixed]
 *               value:
 *                 type: integer
 *                 minimum: 1
 *                 example: 30
 *               minSpend:
 *                 type: integer
 *                 minimum: 0
 *               expiresAt:
 *                 type: string
 *                 format: date-time
 *               usageLimit:
 *                 type: integer
 *                 minimum: 1
 *                 nullable: true
 *               perCustomerLimit:
 *                 type: integer
 *                 minimum: 1
 *               isActive:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Coupon updated successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       422:
 *         description: Validation failed.
 */
router.patch(
  "/:id",
  ...admin,
  validate(updateCouponSchema),
  couponController.update
);

/**
 * @swagger
 * /coupons/{id}:
 *   delete:
 *     summary: Delete a coupon
 *     description: Deletes an existing coupon. Admin access is required.
 *     tags: [Coupons]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Coupon ID
 *     responses:
 *       204:
 *         description: Coupon deleted successfully. No response body.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 */
router.delete("/:id", ...admin, couponController.remove);

module.exports = router;
