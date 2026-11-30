const rateLimit = require("express-rate-limit");
const AppError = require("../utils/AppError");

// Each signed-in user gets a fixed number of AI requests per 10 minutes
const aiRateLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: parseInt(process.env.AI_RATE_LIMIT_MAX) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.user ? req.user._id.toString() : "anonymous"),
  handler: (req, res, next) =>
    next(new AppError(429, "AI_RATE_LIMITED", "Too many AI requests. Please try again in a few minutes.")),
});

module.exports = aiRateLimit;