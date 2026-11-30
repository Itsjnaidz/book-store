const express = require("express");
const protect = require("../middleware/auth");
const requireRole = require("../middleware/roles");
const validate = require("../middleware/validate");
const {
  createCategorySchema,
  updateCategorySchema,
} = require("../validators/categoryValidators");
const categoryController = require("../controllers/categoryController");

const router = express.Router();

/**
 * @swagger
 * /categories:
 *   get:
 *     summary: Get all categories
 *     description: Retrieves the available book categories.
 *     tags: [Categories]
 *     responses:
 *       200:
 *         description: Categories retrieved successfully.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         example: "674a1b2c3d4e5f6789012345"
 *                       name:
 *                         type: string
 *                         example: "Textbooks"
 *                       description:
 *                         type: string
 *                         example: "Course textbooks"
 */

router.get("/", categoryController.list);

/**
 * @swagger
 * /categories/{id}:
 *   patch:
 *     summary: Update a category
 *     description: Updates an existing book category. Admin access is required.
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Category ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 80
 *                 example: "Reference Books"
 *               description:
 *                 type: string
 *                 maxLength: 300
 *                 example: "Updated category description"
 *     responses:
 *       200:
 *         description: Category updated successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       404:
 *         description: Category not found.
 *       422:
 *         description: Validation failed.
 */

router.post(
  "/",
  protect,
  requireRole("admin"),
  validate(createCategorySchema),
  categoryController.create
);
router.patch(
  "/:id",
  protect,
  requireRole("admin"),
  validate(updateCategorySchema),
  categoryController.update
);

/**
 * @swagger
 * /categories/{id}:
 *   delete:
 *     summary: Delete a category
 *     description: Deletes an existing book category. Admin access is required.
 *     tags: [Categories]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Category ID
 *     responses:
 *       204:
 *         description: Category deleted successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       404:
 *         description: Category not found.
 */

router.delete("/:id", protect, requireRole("admin"), categoryController.remove);

module.exports = router;