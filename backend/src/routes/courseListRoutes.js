
const express = require("express");
const protect = require("../middleware/auth");
const requireRole = require("../middleware/roles");
const validate = require("../middleware/validate");
const {
  createCourseListSchema,
  updateCourseListSchema,
  addToCartSchema,
} = require("../validators/courseListValidators");
const controller = require("../controllers/courseListController");

const router = express.Router();
const admin = [protect, requireRole("admin")];

 /**
 * @swagger
 * tags:
 *   - name: Course Lists
 *     description: Published course book lists and admin management
 */

/**
 * @swagger
 * /course-lists:
 *   get:
 *     summary: List published course lists
 *     tags: [Course Lists]
 *     responses:
 *       200:
 *         description: Published course lists retrieved
 */
router.get("/", controller.list);

/**
 * @swagger
 * /course-lists/admin/all:
 *   get:
 *     summary: List all course lists (admin)
 *     tags: [Course Lists]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All course lists retrieved
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 */
router.get("/admin/all", ...admin, controller.adminList);

/**
 * @swagger
 * /course-lists/admin/{id}:
 *   get:
 *     summary: Get a course list by ID (admin)
 *     tags: [Course Lists]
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
 *         description: Course list retrieved
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Course list not found
 */
router.get("/admin/:id", ...admin, controller.adminGet);

/**
 * @swagger
 * /course-lists/{idOrCode}:
 *   get:
 *     summary: Get a published course list by ID or course code
 *     tags: [Course Lists]
 *     parameters:
 *       - in: path
 *         name: idOrCode
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Published course list retrieved
 *       404:
 *         description: Course list not found
 */
router.get("/:idOrCode", controller.getPublic);

/**
 * @swagger
 * /course-lists:
 *   post:
 *     summary: Create a course list (admin)
 *     tags: [Course Lists]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - courseCode
 *               - courseTitle
 *               - term
 *             properties:
 *               courseCode:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 20
 *                 example: IT101
 *               courseTitle:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 150
 *               term:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 30
 *               instructor:
 *                 type: string
 *                 maxLength: 100
 *               items:
 *                 type: array
 *                 maxItems: 30
 *                 items:
 *                   type: object
 *                   required:
 *                     - bookId
 *                   properties:
 *                     bookId:
 *                       type: string
 *                       pattern: "^[0-9a-fA-F]{24}$"
 *                     requirement:
 *                       type: string
 *                       enum: [required, recommended]
 *                       default: required
 *     responses:
 *       201:
 *         description: Course list created
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       422:
 *         description: Invalid course list data
 */
router.post("/", ...admin, validate(createCourseListSchema), controller.create);

/**
 * @swagger
 * /course-lists/{id}:
 *   patch:
 *     summary: Update a course list (admin)
 *     description: If items is provided, it replaces the complete existing item list.
 *     tags: [Course Lists]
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
 *             properties:
 *               courseCode:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 20
 *               courseTitle:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 150
 *               term:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 30
 *               instructor:
 *                 type: string
 *                 maxLength: 100
 *               items:
 *                 type: array
 *                 maxItems: 30
 *                 items:
 *                   type: object
 *                   required:
 *                     - bookId
 *                   properties:
 *                     bookId:
 *                       type: string
 *                       pattern: "^[0-9a-fA-F]{24}$"
 *                     requirement:
 *                       type: string
 *                       enum: [required, recommended]
 *     responses:
 *       200:
 *         description: Course list updated
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       422:
 *         description: Invalid update data
 */
router.patch("/:id", ...admin, validate(updateCourseListSchema), controller.update);

/**
 * @swagger
 * /course-lists/{id}/publish:
 *   post:
 *     summary: Publish a course list (admin)
 *     tags: [Course Lists]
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
 *         description: Course list published
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Course list not found
 */
router.post("/:id/publish", ...admin, controller.publish);

/**
 * @swagger
 * /course-lists/{id}/unpublish:
 *   post:
 *     summary: Unpublish a course list (admin)
 *     tags: [Course Lists]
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
 *         description: Course list unpublished
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 *       404:
 *         description: Course list not found
 */
router.post("/:id/unpublish", ...admin, controller.unpublish);

/**
 * @swagger
 * /course-lists/{id}:
 *   delete:
 *     summary: Delete a course list (admin)
 *     tags: [Course Lists]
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
 *         description: Course list deleted
 *       204:
 *         description: Course list deleted without response body
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 */
router.delete("/:id", ...admin, controller.remove);

/**
 * @swagger
 * /course-lists/{id}/add-to-cart:
 *   post:
 *     summary: Add books from a course list to the customer's cart
 *     tags: [Course Lists]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               includeRecommended:
 *                 type: boolean
 *                 description: Whether recommended books should also be included
 *     responses:
 *       200:
 *         description: Course list books added to cart
 *       401:
 *         description: Authentication required
 *       422:
 *         description: Invalid request data
 */
router.post(
  "/:id/add-to-cart",
  protect,
  validate(addToCartSchema),
  controller.addToCart
);

module.exports = router;
