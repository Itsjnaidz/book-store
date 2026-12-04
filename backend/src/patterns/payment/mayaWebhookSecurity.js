
const crypto = require("crypto");

// Official Maya sandbox webhook verification public keys.
// These are PUBLIC keys, not API secrets.
const MAYA_SANDBOX_PUBLIC_KEYS = [
  `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAjNkSX6p+goDPaPAYuTzT
zKTCBeLhh8FkPMbZxDKTUxF93dOwiC7jsdx7KyopupeLosiVlbs+gpAJ7XBQP/Ex
giyzXC9TljpyvkUQfyRPMAMKq+BzxdUliTl6hgrLBsH28CP5FuPHCsfxDXe7mDtv
9H4mP3SKO0HfkZ45tudxD9CWbwWKF0lU9LRbLlJ0y7KEaK7Rv9fI1Dp/KPT+9pls
tU+CPNKaxJjGRKGuxW2AOCabSD0cTZNXki+K51mNoma7Mj1HMhnsR68FGJvCqk1q
Wsr3q8+EUMVPBMX+5nKATfZYGvxg4ytzT8pnEVeWl6phYKviB9aVVwurh1gDJB4r
lQIDAQAB
-----END PUBLIC KEY-----`,

  `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAp14gezqq4dGWu7EZ7BHx
8wD3y1hqxwQR7UYPXtXJP+WngN4wqwatjsnQaRGnmdPRG8VEzUzw9PlR7t7P24uW
+J08xBrtTVouD2MKglcIcy13rt1XL79zr/LIAFMFI6f4O8/OQi1xsGsZ6xarD+wl
OQKG4W66I3yp2jNAbge25eSPuo0BNqPWvebMcIYJu4f3Fxu1eDgeM6zCEqLc6+jX
cNTP/zFHCvQaiIlLOqfgXDRPBcHPPZ2qcB99UVPAHXBKsKdtBB2w2qT2l99MlTAB
iRy+IKtVQcQyRP7T8blegO25x35G2CZ3VCKPkmUen3eXQ4+r5fVlzEIBSfNvBwT9
jQIDAQAB
-----END PUBLIC KEY-----`,
];

const TIMESTAMP_TOLERANCE_MS = 5 * 60 * 1000;

// Converts nested Maya JSON into flattened key=value strings.
// Empty, null, and undefined values are excluded as specified by Maya.

function flattenObjectToString(obj, prefix = "", data = []) {
  if (obj === null || typeof obj !== "object") {
    throw new Error("Webhook payload must be an object");
  }

  Object.entries(obj).forEach(([key, value]) => {
    const fullKey = prefix ? `${prefix}.${key}` : key;

    if (
      value === null ||
      value === undefined ||
      value === "" ||
      (typeof value === "object" && Object.keys(value).length === 0)
    ) {
      return;
    }

    if (typeof value === "object") {
      flattenObjectToString(value, fullKey, data);
      return;
    }

    data.push(`${fullKey}=${String(value)}`);
  });

  return data;
}


// Extracts nonce and v1 from Maya's signature header.
function parseMayaSignatureHeader(header) {
  if (typeof header !== "string" || !header.trim()) {
    return null;
  }

  const fields = {};

  for (const part of header.split(",")) {
    const separator = part.indexOf("=");

    if (separator <= 0) continue;

    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();

    fields[key] = value;
  }

  if (
    !fields.nonce ||
    !fields.v1 ||
    !/^[0-9a-f]+$/i.test(fields.v1)
  ) {
    return null;
  }

  return {
    nonce: fields.nonce,
    signature: fields.v1,
  };
}

// Validates Maya's timestamp against a five-minute tolerance.
function verifyMayaTimestamp(timestampHeader, now = Date.now()) {
  if (
    typeof timestampHeader !== "string" ||
    !/^\d+$/.test(timestampHeader)
  ) {
    return false;
  }

  const timestamp = Number(timestampHeader);

  if (!Number.isSafeInteger(timestamp)) {
    return false;
  }

  return Math.abs(now - timestamp) <= TIMESTAMP_TOLERANCE_MS;
}

// Verifies Maya's RSA-SHA256 signature using both public keys.
function verifyMayaWebhook(
  rawBody,
  signatureHeader,
  timestampHeader,
  publicKeys = MAYA_SANDBOX_PUBLIC_KEYS,
  now = Date.now()
) {
  if (!Buffer.isBuffer(rawBody)) {
    return false;
  }

  if (!Array.isArray(publicKeys) || publicKeys.length === 0) {
    return false;
  }

  if (!verifyMayaTimestamp(timestampHeader, now)) {
    return false;
  }

  const parsedSignature = parseMayaSignatureHeader(signatureHeader);

  if (!parsedSignature) {
    return false;
  }

  let payload;

  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return false;
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    return false;
  }

  let verificationString;

  try {
    const flattened = flattenObjectToString(payload).sort();
    verificationString =
      `${flattened.join("&")}&nonce=${parsedSignature.nonce}`;
  } catch {
    return false;
  }

  return publicKeys.some((publicKey) => {
    try {
      const verifier = crypto.createVerify("RSA-SHA256");

      verifier.update(verificationString, "utf8");
      verifier.end();

      return verifier.verify(
        publicKey,
        parsedSignature.signature,
        "hex"
      );
    } catch {
      return false;
    }
  });
}

module.exports = {
  flattenObjectToString,
  parseMayaSignatureHeader,
  verifyMayaTimestamp,
  verifyMayaWebhook,
  MAYA_SANDBOX_PUBLIC_KEYS,
};
