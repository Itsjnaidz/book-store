const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

function signToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function register({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "Email is already registered");
  }

  const hashed = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, password: hashed });

  return { token: signToken(user), user: publicUser(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+password");

  // Same generic message for wrong email or wrong password
  const invalid = new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  if (!user) throw invalid;

  const match = await bcrypt.compare(password, user.password);
  if (!match) throw invalid;

  return { token: signToken(user), user: publicUser(user) };
}

module.exports = { register, login };