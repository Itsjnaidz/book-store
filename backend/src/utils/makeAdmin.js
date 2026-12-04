require("dotenv").config();
require("../config/db");

const mongoose = require("mongoose");
const User = require("../models/User");
const dns = require("dns");

dns.setServers(["8.8.8.8", "1.1.1.1"]);
async function run() {
  const email = process.argv[2];
  if (!email) {
    console.log("Usage: node src/utils/makeAdmin.js user@email.com");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOneAndUpdate(
    { email: email.toLowerCase() },
    { role: "admin" },
    { returnDocument: "after" }
  );
  console.log(user ? `${user.email} is now an admin` : "User not found");
  await mongoose.disconnect();
}

run();