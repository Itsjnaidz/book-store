const rateLimit = require("express-rate-limit");
const AppError = require("../utils/AppError");

function makeLimiter({ windowMs, limit, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next) => next(new AppError(429, "RATE_LIMITED", message)),
  });
}

// Every API request, per IP
const apiLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  limit: parseInt(process.env.RATE_LIMIT_MAX) || 300,
  message: "Too many requests. Please slow down.",
});

// Failed logins only (successful ones do not count), per IP
const loginLimiter = makeLimiter({
  windowMs: 15 * 60 * 1000,
  limit: parseInt(process.env.LOGIN_RATE_LIMIT_MAX) || 10,
  message: "Too many login attempts. Please try again in 15 minutes.",
  skipSuccessfulRequests: true,
});

// Account creation, per IP
const registerLimiter = makeLimiter({
  windowMs: 60 * 60 * 1000,
  limit: parseInt(process.env.LOGIN_RATE_LIMIT_MAX) || 10,
  message: "Too many sign-ups from this address. Please try again later.",
});

module.exports = { apiLimiter, loginLimiter, registerLimiter };