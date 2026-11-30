require("dotenv").config();

const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);


const mongoose = require("mongoose");

async function run() {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Refusing to reset: NODE_ENV must be explicitly set to development.");
  }

  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is missing.");
  }

  if (!process.env.RESET_DB_NAME) {
    throw new Error("RESET_DB_NAME is missing. Set it to your development database name.");
  }

  await mongoose.connect(process.env.MONGO_URI);

  const dbName = mongoose.connection.name;

  if (dbName !== process.env.RESET_DB_NAME) {
    throw new Error(
      `Database mismatch. Expected "${process.env.RESET_DB_NAME}", connected to "${dbName}".`
    );
  }

  if (!process.argv.includes("--yes")) {
    console.log(`Connected to approved development database "${dbName}".`);
    console.log("No data was deleted.");
    console.log("Use --yes only when you intentionally want to clear this database.");
    await mongoose.disconnect();
    return;
  }

  const collections = await mongoose.connection.db.listCollections().toArray();

  for (const collection of collections) {
    if (collection.name.startsWith("system.")) continue;

    const result = await mongoose.connection.db
      .collection(collection.name)
      .deleteMany({});

    console.log(`Cleared ${collection.name}: ${result.deletedCount} document(s)`);
  }

  console.log(`Database "${dbName}" is now empty (indexes kept).`);
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error("Reset failed:", err.message);
  await mongoose.disconnect();
  process.exit(1);
});
