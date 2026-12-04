
function checkEnv() {
  const isProd = process.env.NODE_ENV === "production";
  const secret = process.env.JWT_SECRET || "";
  const provider = (
    process.env.PAYMENT_PROVIDER || "paymongo"
  ).trim().toLowerCase();

  const problems = [];

  // Database configuration.
  if (!process.env.MONGO_URI) {
    problems.push("MONGO_URI is missing");
  }

  // JWT security.
  if (secret.length < 32) {
    problems.push("JWT_SECRET must be at least 32 characters");
  }

  if (isProd && secret.startsWith("change_this")) {
    problems.push("JWT_SECRET is still the placeholder");
  }

  // Production frontend configuration.
  if (isProd && !process.env.FRONTEND_URL) {
    problems.push("FRONTEND_URL is missing (needed for CORS)");
  }

  // Validate selected payment provider.
  const supportedProviders = [
    "mock",
    "paymongo",
    "maya",
  ];

  if (!supportedProviders.includes(provider)) {
    problems.push(
      `Unknown PAYMENT_PROVIDER "${provider}". Supported: ${supportedProviders.join(", ")}`
    );
  }

  // Maya credentials are required only when Maya is active.
  if (provider === "maya") {
    if (!process.env.MAYA_PUBLIC_API_KEY) {
      problems.push("MAYA_PUBLIC_API_KEY is missing");
    }

    if (!process.env.MAYA_SECRET_API_KEY) {
      problems.push("MAYA_SECRET_API_KEY is missing");
    }
  }

  // Stop startup when configuration is invalid.
  if (problems.length) {
    console.error(
      "Startup check failed:\n - " + problems.join("\n - ")
    );

    process.exit(1);
  }

  if (!isProd && secret.startsWith("change_this")) {
    console.warn(
      "Warning: JWT_SECRET is still the placeholder. Replace it before deploying."
    );
  }
}

module.exports = checkEnv;
