const crypto = require("crypto");
const AppError = require("../utils/AppError");

function requestId(req, res, next) {
  req.id = crypto.randomUUID();
  res.setHeader("X-Request-Id", req.id);
  next();
}

function notFound(req, res, next) {
  next(new AppError(404, "NOT_FOUND", `Route ${req.method} ${req.originalUrl} not found`));
}

function errorHandler(err, req, res, next) {
  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Something went wrong";
  let details = null;

  if (err instanceof AppError) {
    status = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err.code === 11000) {
    status = 409;
    code = "DUPLICATE";
    message = "A record with that value already exists";
  } else if (err.name === "CastError") {
    status = 400;
    code = "INVALID_ID";
    message = "Invalid ID format";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "Malformed JSON body";
  } else if (err.type === "entity.too.large") {
    status = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Request body is too large";
  } else {
    // Unexpected error: log details on the server only
    console.error(`[${req.id}]`, err);
  }

  res.status(status).json({
    success: false,
    error: { code, message, details },
    requestId: req.id,
  });
}

module.exports = { requestId, notFound, errorHandler };