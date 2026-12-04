
const crypto = require("crypto");

const {
  flattenObjectToString,
  parseMayaSignatureHeader,
  verifyMayaTimestamp,
  verifyMayaWebhook,
  MAYA_SANDBOX_PUBLIC_KEYS,
} = require("../src/patterns/payment/mayaWebhookSecurity");

describe("Maya Webhook Security", () => {
  let keyPair1;
  let keyPair2;

  const now = 1800000000000;

  const payload = {
    id: "maya-payment-001",
    isPaid: true,
    paymentStatus: "PAYMENT_SUCCESS",
    amount: 500,
    currency: "PHP",
    fundSource: {
      type: "maya-wallet",
      details: {
        last4: "1234",
      },
    },
  };

  beforeAll(() => {
    keyPair1 = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: {
        type: "spki",
        format: "pem",
      },
      privateKeyEncoding: {
        type: "pkcs8",
        format: "pem",
      },
    });

    keyPair2 = crypto.generateKeyPairSync("rsa", {
      modulusLength: 2048,
      publicKeyEncoding: {
        type: "spki",
        format: "pem",
      },
      privateKeyEncoding: {
        type: "pkcs8",
        format: "pem",
      },
    });
  });

  function createSignature(data, nonce, privateKey) {
    const flattened = flattenObjectToString(data).sort();

    const verificationString =
      `${flattened.join("&")}&nonce=${nonce}`;

    const signer = crypto.createSign("RSA-SHA256");
    signer.update(verificationString, "utf8");
    signer.end();

    return signer.sign(privateKey, "hex");
  }

  function createHeaders(
    data = payload,
    privateKey = keyPair1.privateKey
  ) {
    const nonce = "test-nonce-123456";
    const signature = createSignature(data, nonce, privateKey);

    return {
      signatureHeader: `nonce=${nonce},v1=${signature}`,
      timestampHeader: String(now),
    };
  }

  describe("Public keys", () => {
    it("loads both official Maya sandbox public keys", () => {
      expect(MAYA_SANDBOX_PUBLIC_KEYS).toHaveLength(2);

      MAYA_SANDBOX_PUBLIC_KEYS.forEach((key) => {
        expect(() => crypto.createPublicKey(key)).not.toThrow();
      });
    });
  });

  describe("Payload flattening", () => {
    it("flattens nested objects correctly", () => {
      const result = flattenObjectToString({
        name: "Test",
        address: {
          city: "Iligan",
          country: "Philippines",
        },
      });

      expect(result).toEqual([
        "name=Test",
        "address.city=Iligan",
        "address.country=Philippines",
      ]);
    });

    it("excludes null, empty strings, empty arrays, and empty objects", () => {
      const result = flattenObjectToString({
        valid: "value",
        nullValue: null,
        emptyString: "",
        emptyArray: [],
        emptyObject: {},
      });

      expect(result).toEqual(["valid=value"]);
    });

    it("flattens arrays using numeric index paths", () => {
      const result = flattenObjectToString({
        items: [
          { name: "Book", quantity: 2 },
          { name: "Pen", quantity: 1 },
        ],
      });

      expect(result).toEqual([
        "items.0.name=Book",
        "items.0.quantity=2",
        "items.1.name=Pen",
        "items.1.quantity=1",
      ]);
    });
  });

  describe("Signature header", () => {
    it("extracts nonce and v1 signature", () => {
      expect(
        parseMayaSignatureHeader("nonce=abc123,v1=deadbeef")
      ).toEqual({
        nonce: "abc123",
        signature: "deadbeef",
      });
    });

    it("rejects a missing signature", () => {
      expect(
        parseMayaSignatureHeader("nonce=abc123")
      ).toBeNull();
    });

    it("rejects an invalid hexadecimal signature", () => {
      expect(
        parseMayaSignatureHeader("nonce=abc123,v1=invalid")
      ).toBeNull();
    });
  });

  describe("Timestamp validation", () => {
    it("accepts a current timestamp", () => {
      expect(
        verifyMayaTimestamp(String(now), now)
      ).toBe(true);
    });

    it("rejects a timestamp older than five minutes", () => {
      const stale = now - (5 * 60 * 1000) - 1;

      expect(
        verifyMayaTimestamp(String(stale), now)
      ).toBe(false);
    });

    it("rejects a timestamp more than five minutes in the future", () => {
      const future = now + (5 * 60 * 1000) + 1;

      expect(
        verifyMayaTimestamp(String(future), now)
      ).toBe(false);
    });

    it("rejects a non-numeric timestamp", () => {
      expect(
        verifyMayaTimestamp("invalid", now)
      ).toBe(false);
    });
  });

  describe("RSA-SHA256 verification", () => {
    it("accepts a valid signature", () => {
      const headers = createHeaders();

      const result = verifyMayaWebhook(
        Buffer.from(JSON.stringify(payload)),
        headers.signatureHeader,
        headers.timestampHeader,
        [keyPair1.publicKey],
        now
      );

      expect(result).toBe(true);
    });

    it("accepts a signature from the second rotation key", () => {
      const headers = createHeaders(payload, keyPair2.privateKey);

      const result = verifyMayaWebhook(
        Buffer.from(JSON.stringify(payload)),
        headers.signatureHeader,
        headers.timestampHeader,
        [
          keyPair1.publicKey,
          keyPair2.publicKey,
        ],
        now
      );

      expect(result).toBe(true);
    });

    it("rejects a modified payload", () => {
      const headers = createHeaders();

      const modifiedPayload = {
        ...payload,
        amount: 999999,
      };

      const result = verifyMayaWebhook(
        Buffer.from(JSON.stringify(modifiedPayload)),
        headers.signatureHeader,
        headers.timestampHeader,
        [keyPair1.publicKey],
        now
      );

      expect(result).toBe(false);
    });

    it("rejects an invalid signature", () => {
      const result = verifyMayaWebhook(
        Buffer.from(JSON.stringify(payload)),
        "nonce=test,v1=deadbeef",
        String(now),
        [keyPair1.publicKey],
        now
      );

      expect(result).toBe(false);
    });

    it("rejects an expired timestamp", () => {
      const headers = createHeaders();

      const result = verifyMayaWebhook(
        Buffer.from(JSON.stringify(payload)),
        headers.signatureHeader,
        String(now - 600000),
        [keyPair1.publicKey],
        now
      );

      expect(result).toBe(false);
    });

    it("rejects a non-Buffer request body", () => {
      const headers = createHeaders();

      expect(
        verifyMayaWebhook(
          JSON.stringify(payload),
          headers.signatureHeader,
          headers.timestampHeader,
          [keyPair1.publicKey],
          now
        )
      ).toBe(false);
    });
  });
});
