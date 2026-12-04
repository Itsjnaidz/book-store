
require("dotenv").config();
require("./config/checkEnv")();

const { startExpirySweep } = require("./jobs/expirySweep");
const { startWebhookWorker } = require("./jobs/webhookWorker");

const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);

      // Existing stock-reservation expiry background job.
      startExpirySweep();

      // Maya webhook background processing.
      // Automatically remains disabled for Mock and PayMongo.
      startWebhookWorker();
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exitCode = 1;
  });
