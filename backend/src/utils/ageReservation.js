require("dotenv").config();
require("../config/db");

const mongoose = require("mongoose");
const StockReservation = require("../models/StockReservation");

(async () => {
  const orderId = process.argv[2];
  if (!orderId) {
    console.log("Usage: node src/utils/ageReservation.js <orderId>");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);
  const r = await StockReservation.updateMany(
    { order: orderId, status: "active" },
    { expiresAt: new Date(Date.now() - 1000) }
  );
  console.log(`Aged ${r.modifiedCount} reservation(s) for order ${orderId}`);
  await mongoose.disconnect();
})();