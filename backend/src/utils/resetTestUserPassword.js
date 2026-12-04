
require("dotenv").config();

const dns = require("dns");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

const TARGET_NAME = "Postman Test Customer";

async function run() {
  const newPassword = process.env.RESET_TEST_PASSWORD;

  if (!newPassword || newPassword.length < 8 || newPassword.length > 100) {
    throw new Error("Password must be between 8 and 100 characters");
  }

  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing");
  }

  dns.setServers(["8.8.8.8", "1.1.1.1"]);

  try {
    await mongoose.connect(process.env.MONGO_URI);

    const users = await User.find({
      name: TARGET_NAME,
      role: "customer",
    })
      .select("_id name email role")
      .limit(2);

    if (users.length === 0) {
      throw new Error("Postman Test Customer was not found");
    }

    if (users.length > 1) {
      throw new Error("Multiple matching accounts found. No password changed.");
    }

    const user = users[0];
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    const result = await User.updateOne(
      { _id: user._id },
      { $set: { password: hashedPassword } }
    );

    if (result.matchedCount !== 1) {
      throw new Error("Password update failed");
    }

    console.log("Password reset successful.");
    console.log("Name:", user.name);
    console.log("Email:", user.email);
    console.log("Role preserved:", user.role);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((err) => {
  console.error("Password reset failed:", err.message);
  process.exitCode = 1;
});
