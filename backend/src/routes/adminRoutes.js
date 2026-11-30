
const express = require("express");
const protect = require("../middleware/auth");
const requireRole = require("../middleware/roles");
const dashboardController = require("../controllers/dashboardController");

const router = express.Router();

// Every route here is admin-only
router.use(protect, requireRole("admin"));

/**
 * @swagger
 * tags:
 *   - name: Admin
 *     description: Administrative dashboard and inventory monitoring
 */

/**
 * @swagger
 * /admin/dashboard:
 *   get:
 *     summary: Get admin dashboard summary
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dashboard summary retrieved
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 */
router.get("/dashboard", dashboardController.summary);

/**
 * @swagger
 * /admin/stock-logs:
 *   get:
 *     summary: Get inventory stock movement logs
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Stock logs retrieved
 *       401:
 *         description: Authentication required
 *       403:
 *         description: Admin access required
 */
router.get("/stock-logs", dashboardController.stockLogs);

module.exports = router;
