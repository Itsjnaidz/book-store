const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

// Checks the token and attaches the user to req.user
async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      throw new AppError(401, "UNAUTHENTICATED", "Please sign in first");
    }

    const token = header.split(" ")[1];
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (e) {
      throw new AppError(401, "INVALID_TOKEN", "Invalid or expired token");
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      throw new AppError(401, "INVALID_TOKEN", "User no longer exists");
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = protect;