const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { requestId, notFound, errorHandler } = require("./middleware/errorHandler");
const AppError = require("./utils/AppError");
const { apiLimiter } = require("./middleware/rateLimiters");

const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");

const app = express();

app.set("trust proxy", 1); // one proxy (Render, Railway) in front, so the rate limiter sees real client IPs
app.use(requestId);
app.use(helmet());

// Only the deployed frontend and local dev may call the API from a browser
app.use(
  cors({
    origin(origin, callback) {
      const allowed = [process.env.FRONTEND_URL, "http://localhost:5173"].filter(Boolean);
      // No Origin header means a non-browser client (Postman, PayMongo webhook)
      if (!origin || allowed.includes(origin)) return callback(null, true);
      callback(new AppError(403, "CORS_NOT_ALLOWED", "This origin is not allowed"));
    },
  })
);

app.use("/api/v1/webhooks", require("./routes/webhookRoutes"));

app.use(express.json({ limit: "20kb" }));
app.use("/api/v1", apiLimiter);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/**
 * @openapi
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Check API health
 *     description: Checks whether the API server is responding.
 *     responses:
 *       200:
 *         description: API is healthy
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
 *                     status:
 *                       type: string
 *                       example: ok
 */

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    data: { status: "ok" },
  });
});

app.use("/api/v1/auth", require("./routes/authRoutes"));
app.use("/api/v1/categories", require("./routes/categoryRoutes"));
app.use("/api/v1/products", require("./routes/bookRoutes"));
app.use("/api/v1/cart", require("./routes/cartRoutes"));
app.use("/api/v1/coupons", require("./routes/couponRoutes"));
app.use("/api/v1/orders", require("./routes/orderRoutes"));
app.use("/api/v1/admin", require("./routes/adminRoutes"));
app.use("/api/v1/course-lists", require("./routes/courseListRoutes"));
app.use("/api/v1/ai", require("./routes/aiRoutes"));




if (process.env.NODE_ENV !== "production") {
  app.get("/api/v1/debug/error", () => {
    throw new Error(
      "Forced test error with secret detail: /home/app/src/secret.js"
    );
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;