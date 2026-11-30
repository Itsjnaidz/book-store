const express = require("express");
const validate = require("../middleware/validate");
const protect = require("../middleware/auth");
const { registerSchema, loginSchema } = require("../validators/authValidators");
const authController = require("../controllers/authController");
const { loginLimiter, registerLimiter } = require("../middleware/rateLimiters");

const router = express.Router();


/**
 * @openapi
 * /auth/register:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Register a new customer
 *     description: Creates a customer account and returns a JWT access token.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - name
 *               - email
 *               - password
 *             properties:
 *               name:
 *                 type: string
 *                 minLength: 2
 *                 maxLength: 100
 *                 example: Juan Dela Cruz
 *               email:
 *                 type: string
 *                 format: email
 *                 maxLength: 150
 *                 example: juan@example.com
 *               password:
 *                 type: string
 *                 minLength: 8
 *                 maxLength: 100
 *                 example: SecurePass123
 *     responses:
 *       201:
 *         description: Customer registered successfully
 *       409:
 *         description: Email is already registered
 *       422:
 *         description: Validation failed
 */


router.post("/register", registerLimiter, validate(registerSchema), authController.register);


/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags:
 *       - Authentication
 *     summary: Log in a customer
 *     description: Authenticates a user and returns a JWT access token.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: juan@example.com
 *               password:
 *                 type: string
 *                 minLength: 1
 *                 maxLength: 100
 *                 example: SecurePass123
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid email or password
 *       422:
 *         description: Validation failed
 */


router.post("/login", loginLimiter, validate(loginSchema), authController.login);


/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags:
 *       - Authentication
 *     summary: Get current user
 *     description: Returns the profile of the currently authenticated user.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authenticated user profile retrieved successfully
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
 *                     id:
 *                       type: string
 *                       example: 64f123456789abcdef123456
 *                     name:
 *                       type: string
 *                       example: Juan Dela Cruz
 *                     email:
 *                       type: string
 *                       example: juan@example.com
 *                     role:
 *                       type: string
 *                       example: customer
 *       401:
 *         description: Authentication required or token invalid
 */


router.get("/me", protect, authController.me);

module.exports = router;