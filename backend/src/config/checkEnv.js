// Stops the server at startup if secrets are missing or too weak
function checkEnv() {
  const isProd = process.env.NODE_ENV === "production";
  const secret = process.env.JWT_SECRET || "";
  const problems = [];

  if (!process.env.MONGO_URI) problems.push("MONGO_URI is missing");
  if (secret.length < 32) problems.push("JWT_SECRET must be at least 32 characters");
  if (isProd && secret.startsWith("change_this")) problems.push("JWT_SECRET is still the placeholder");
  if (isProd && !process.env.FRONTEND_URL) problems.push("FRONTEND_URL is missing (needed for CORS)");

  if (problems.length) {
    console.error("Startup check failed:\n - " + problems.join("\n - "));
    process.exit(1);
  }
  if (!isProd && secret.startsWith("change_this")) {
    console.warn("Warning: JWT_SECRET is still the placeholder. Replace it before deploying.");
  }
}

module.exports = checkEnv;