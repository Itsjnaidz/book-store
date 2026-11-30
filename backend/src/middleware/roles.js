const AppError = require("../utils/AppError");

// Usage: requireRole("admin")
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, "FORBIDDEN", "You do not have permission"));
    }
    next();
  };
}

module.exports = requireRole;