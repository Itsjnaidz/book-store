const express = require("express");
const protect = require("../middleware/auth");
const requireRole = require("../middleware/roles");
const validate = require("../middleware/validate");
const {
  createBookSchema,
  updateBookSchema,
  stockSchema,
} = require("../validators/bookValidators");
const bookController = require("../controllers/bookController");

const router = express.Router();
const admin = [protect, requireRole("admin")];

/**
 * @openapi
 * /products:
 *   get:
 *     tags:
 *       - Books
 *     summary: Get all active books
 *     description: Returns a paginated list of active books with optional search, filtering, and sorting.
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by book title or author.
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by category MongoDB ObjectId.
 *       - in: query
 *         name: courseCode
 *         schema:
 *           type: string
 *         description: Filter by course code.
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Minimum book price in centavos.
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Maximum book price in centavos.
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum:
 *             - newest
 *             - price_asc
 *             - price_desc
 *           default: newest
 *         description: Sort books by newest, lowest price, or highest price.
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number.
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Number of books per page.
 *     responses:
 *       200:
 *         description: Books retrieved successfully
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
 *                       title:
 *                         type: string
 *                         example: Clean Code
 *                       author:
 *                         type: string
 *                         example: Robert Martin
 *                       price:
 *                         type: number
 *                         example: 45000
 *                       stock:
 *                         type: integer
 *                         example: 10
 *                       courseCode:
 *                         type: string
 *                         example: IT101
 *                 meta:
 *                   type: object
 *                   properties:
 *                     total:
 *                       type: integer
 *                       example: 25
 *                     page:
 *                       type: integer
 *                       example: 1
 *                     limit:
 *                       type: integer
 *                       example: 10
 *       422:
 *         description: Invalid category ID
 */

router.get("/", bookController.list);

/**
 * @openapi
 * /products/admin/list:
 *   get:
 *     tags:
 *       - Books
 *     summary: Get all books for administrators
 *     description: Returns a paginated list of books, including inactive books. Requires administrator access.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Search by book title or author.
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter by category MongoDB ObjectId.
 *       - in: query
 *         name: courseCode
 *         schema:
 *           type: string
 *         description: Filter by course code.
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Minimum price in centavos.
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Maximum price in centavos.
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum:
 *             - newest
 *             - price_asc
 *             - price_desc
 *           default: newest
 *         description: Sort by newest, lowest price, or highest price.
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         description: Page number.
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 10
 *         description: Number of books per page.
 *     responses:
 *       200:
 *         description: Books retrieved successfully
 *       401:
 *         description: Authentication required or token invalid
 *       403:
 *         description: Administrator access required
 *       422:
 *         description: Invalid category ID
 */

router.get("/admin/list", ...admin, bookController.adminList); // must be before /:id

/**
 * @swagger
 * /products/preorders:
 *   get:
 *     summary: Get upcoming pre-order books
 *     description: Returns active pre-order books that have not yet reached their release date.
 *     tags: [Books]
 *     responses:
 *       200:
 *         description: Upcoming pre-order books retrieved successfully.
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
 *                       id:
 *                         type: string
 *                         example: "674a1b2c3d4e5f6789012345"
 *                       title:
 *                         type: string
 *                         example: "Clean Code"
 *                       author:
 *                         type: string
 *                         example: "Robert Martin"
 *                       price:
 *                         type: number
 *                         description: Price in centavos.
 *                         example: 45000
 *                       category:
 *                         type: object
 *                         description: Populated category information.
 *                       releaseDate:
 *                         type: string
 *                         format: date-time
 *                       copiesLeft:
 *                         type: integer
 *                         example: 20
 *                       maxPerCustomer:
 *                         type: integer
 *                         example: 2
 */
router.get("/preorders", bookController.preOrders);

/**
 * @swagger
 * /products/admin/preorders:
 *   get:
 *     summary: Get pre-order allocation report
 *     description: Returns upcoming pre-order books and their allocation, order, and revenue statistics.
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Pre-order report retrieved successfully.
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
 *                       id:
 *                         type: string
 *                         example: "674a1b2c3d4e5f6789012345"
 *                       title:
 *                         type: string
 *                         example: "Clean Code"
 *                       releaseDate:
 *                         type: string
 *                         format: date-time
 *                       copiesLeft:
 *                         type: integer
 *                         example: 20
 *                       unitsPreOrdered:
 *                         type: integer
 *                         example: 5
 *                       orders:
 *                         type: integer
 *                         example: 3
 *                       revenue:
 *                         type: number
 *                         description: Revenue in centavos.
 *                         example: 225000
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 */
router.get("/admin/preorders", ...admin, bookController.preOrderReport);


/**
 * @openapi
 * /products/{id}:
 *   get:
 *     tags:
 *       - Books
 *     summary: Get a book by ID
 *     description: Retrieves the details of a single active book using its MongoDB ObjectId.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: MongoDB ObjectId of the book.
 *         example: 64f123456789abcdef123456
 *     responses:
 *       200:
 *         description: Book retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     title:
 *                       type: string
 *                       example: Clean Code
 *                     author:
 *                       type: string
 *                       example: Robert Martin
 *                     isbn:
 *                       type: string
 *                       example: "9780132350884"
 *                     description:
 *                       type: string
 *                       example: A handbook of agile software craftsmanship.
 *                     price:
 *                       type: number
 *                       example: 45000
 *                     stock:
 *                       type: integer
 *                       example: 10
 *                     category:
 *                       type: object
 *                       properties:
 *                         name:
 *                           type: string
 *                           example: Textbooks
 *                     imageUrl:
 *                       type: string
 *                       example: https://example.com/book.jpg
 *                     isActive:
 *                       type: boolean
 *                       example: true
 *                     isPreOrder:
 *                       type: boolean
 *                       example: false
 *                     courseCode:
 *                       type: string
 *                       example: IT101
 *       404:
 *         description: Book not found or inactive
 */

router.get("/:id", bookController.getOne);

/**
 * @swagger
 * /products:
 *   post:
 *     summary: Create a new book
 *     description: Creates a book. Price must be provided as whole centavos. Admin access is required.
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - author
 *               - price
 *               - stock
 *               - category
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *                 example: "Clean Code"
 *               author:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 150
 *                 example: "Robert Martin"
 *               isbn:
 *                 type: string
 *                 maxLength: 20
 *                 example: "9780132350884"
 *               description:
 *                 type: string
 *                 maxLength: 2000
 *               price:
 *                 type: integer
 *                 minimum: 0
 *                 description: Price in whole centavos.
 *                 example: 45000
 *               stock:
 *                 type: integer
 *                 minimum: 0
 *                 example: 10
 *               category:
 *                 type: string
 *                 pattern: "^[0-9a-fA-F]{24}$"
 *                 description: MongoDB category ObjectId.
 *               imageUrl:
 *                 type: string
 *                 maxLength: 500
 *               isActive:
 *                 type: boolean
 *                 default: true
 *               isPreOrder:
 *                 type: boolean
 *                 default: false
 *               releaseDate:
 *                 type: string
 *                 format: date-time
 *               courseCode:
 *                 type: string
 *                 maxLength: 20
 *     responses:
 *       201:
 *         description: Book created successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       422:
 *         description: Validation failed.
 */
router.post("/", ...admin, validate(createBookSchema), bookController.create);

/**
 * @swagger
 * /products/{id}:
 *   patch:
 *     summary: Update a book
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: "^[0-9a-fA-F]{24}$"
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 200
 *               author:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 150
 *               isbn:
 *                 type: string
 *                 maxLength: 20
 *               description:
 *                 type: string
 *                 maxLength: 2000
 *               price:
 *                 type: integer
 *                 minimum: 0
 *                 description: Price in centavos.
 *               category:
 *                 type: string
 *               imageUrl:
 *                 type: string
 *                 maxLength: 500
 *               isActive:
 *                 type: boolean
 *               isPreOrder:
 *                 type: boolean
 *               releaseDate:
 *                 type: string
 *                 format: date-time
 *               courseCode:
 *                 type: string
 *                 maxLength: 20
 *     responses:
 *       200:
 *         description: Book updated successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       404:
 *         description: Book not found.
 *       422:
 *         description: Validation failed.
 */

router.patch("/:id", ...admin, validate(updateBookSchema), bookController.update);

/**
 * @swagger
 * /products/{id}/stock:
 *   patch:
 *     summary: Adjust book stock
 *     description: Updates book stock and records the adjustment reason.
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: "^[0-9a-fA-F]{24}$"
 *         description: MongoDB book ObjectId.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - newStock
 *               - reason
 *             properties:
 *               newStock:
 *                 type: integer
 *                 minimum: 0
 *                 example: 15
 *               reason:
 *                 type: string
 *                 minLength: 3
 *                 maxLength: 200
 *                 example: "New inventory received"
 *     responses:
 *       200:
 *         description: Stock adjusted successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       404:
 *         description: Book not found.
 *       422:
 *         description: Validation failed.
 */

router.patch("/:id/stock", ...admin, validate(stockSchema), bookController.adjustStock);

/**
 * @swagger
 * /products/{id}:
 *   delete:
 *     summary: Delete a book
 *     description: Deletes or deactivates a book from the store.
 *     tags: [Books]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           pattern: "^[0-9a-fA-F]{24}$"
 *         description: MongoDB book ObjectId.
 *     responses:
 *       204:
 *         description: Book deleted successfully.
 *       401:
 *         description: Authentication required.
 *       403:
 *         description: Admin access required.
 *       404:
 *         description: Book not found.
 */

router.delete("/:id", ...admin, bookController.remove);

module.exports = router;