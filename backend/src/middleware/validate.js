const AppError = require("../utils/AppError");

// Usage: validate(zodSchema) -> checks req.body
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));
      return next(new AppError(422, "VALIDATION_ERROR", "Invalid input", details));
    }

    req.body = result.data; // cleaned data, unknown fields removed
    next();
  };
}

module.exports = validate;