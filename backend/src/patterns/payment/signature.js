const crypto = require("crypto");

function sign(secret, timestamp, rawBody) {
  return crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

function safeEqual(a, b) {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

// Header format: "t=1700000000,te=<test signature>,li=<live signature>"
// rawBody must be the exact bytes received, not re-serialized JSON.
function verifyHeader(secret, header, rawBody, field = "te") {
  if (!secret || !header || rawBody === undefined || rawBody === null) return false;

  const parts = {};
  for (const piece of String(header).split(",")) {
    const i = piece.indexOf("=");
    if (i > 0) parts[piece.slice(0, i).trim()] = piece.slice(i + 1).trim();
  }

  const timestamp = parts.t;
  const provided = parts[field];
  if (!timestamp || !provided) return false;

  return safeEqual(sign(secret, timestamp, rawBody.toString("utf8")), provided);
}

module.exports = { sign, verifyHeader };