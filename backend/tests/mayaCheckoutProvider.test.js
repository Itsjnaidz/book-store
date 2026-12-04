
const crypto = require("crypto");

const MayaCheckoutProvider = require("../src/patterns/payment/MayaCheckoutProvider");
const {
  flattenObjectToString,
} = require("../src/patterns/payment/mayaWebhookSecurity");

describe("Maya Checkout Provider", () => {
  let provider;
  let keyPair;

  beforeAll(() => {
    keyPair = crypto.generateKeyPairSync("rsa", {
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

    provider = new MayaCheckoutProvider({
      publicKey: "test-public-key",
      secretKey: "test-secret-key",
      webhookPublicKeys: [keyPair.publicKey],
    });
  });

  function makePayload(overrides = {}) {
    return {
      id: "maya-payment-001",
      paymentStatus: "PAYMENT_SUCCESS",
      totalAmount: {
        value: 500,
        currency: "PHP",
      },
      ...overrides,
    };
  }

  function createSignature(rawBody) {
    const nonce = "provider-test-nonce";
    const payload = JSON.parse(rawBody.toString("utf8"));
    const flattened = flattenObjectToString(payload).sort();

    const verificationString =
      `${flattened.join("&")}&nonce=${nonce}`;

    const signer = crypto.createSign("RSA-SHA256");
    signer.update(verificationString, "utf8");
    signer.end();

    const signature = signer.sign(keyPair.privateKey, "hex");

    return `nonce=${nonce},v1=${signature}`;
  }

  describe("Provider configuration", () => {
    it("uses the maya provider name", () => {
      expect(provider.name).toBe("maya");
    });

    returnDocument: "after"
  });

  describe("Webhook verification", () => {
    it("accepts a valid Maya webhook signature", () => {
      const rawBody = Buffer.from(JSON.stringify(makePayload()));
      const signature = createSignature(rawBody);
      const timestamp = String(Date.now());

      expect(
        provider.verifyWebhook(rawBody, signature, timestamp)
      ).toBe(true);
    });

    it("rejects a modified webhook payload", () => {
      const rawBody = Buffer.from(JSON.stringify(makePayload()));
      const signature = createSignature(rawBody);

      const modifiedBody = Buffer.from(
        JSON.stringify(
          makePayload({
            totalAmount: {
              value: 999,
              currency: "PHP",
            },
          })
        )
      );

      expect(
        provider.verifyWebhook(
          modifiedBody,
          signature,
          String(Date.now())
        )
      ).toBe(false);
    });

    it("rejects a missing timestamp", () => {
      const rawBody = Buffer.from(JSON.stringify(makePayload()));
      const signature = createSignature(rawBody);

      expect(
        provider.verifyWebhook(rawBody, signature, undefined)
      ).toBe(false);
    });

    it("rejects an invalid signature", () => {
      const rawBody = Buffer.from(JSON.stringify(makePayload()));

      expect(
        provider.verifyWebhook(
          rawBody,
          "nonce=test,v1=deadbeef",
          String(Date.now())
        )
      ).toBe(false);
    });
  });

  describe("Webhook event parsing", () => {
    it("parses a successful payment notification", () => {
      const payload = makePayload();

      const event = provider.parseWebhookEvent(
        Buffer.from(JSON.stringify(payload))
      );

      expect(event).toEqual({
        eventId: "maya:maya-payment-001:PAYMENT_SUCCESS",
        type: "payment.paid",
        sessionId: "maya-payment-001",
        amount: 50000,
        currency: "PHP",
        raw: payload,
      });
    });

    it("converts the legacy amount field from pesos to centavos", () => {
      const payload = {
        id: "maya-payment-002",
        status: "PAYMENT_SUCCESS",
        amount: 10,
        currency: "PHP",
      };

      const event = provider.parseWebhookEvent(
        Buffer.from(JSON.stringify(payload))
      );

      expect(event.amount).toBe(1000);
      expect(event.currency).toBe("PHP");
      expect(event.type).toBe("payment.paid");
    });

    it.each([
      "PAYMENT_FAILED",
      "PAYMENT_EXPIRED",
      "PAYMENT_CANCELLED",
      "AUTHORIZED",
    ])("ignores the %s status", (status) => {
      const payload = makePayload({
        paymentStatus: status,
      });

      const event = provider.parseWebhookEvent(
        Buffer.from(JSON.stringify(payload))
      );

      expect(event.type).toBe("ignored");
      expect(event.sessionId).toBe(payload.id);
      expect(event.eventId).toBe(
        `maya:${payload.id}:${status}`
      );
    });

    it("creates different event IDs for different payment statuses", () => {
      const success = makePayload({
        paymentStatus: "PAYMENT_SUCCESS",
      });

      const failed = makePayload({
        paymentStatus: "PAYMENT_FAILED",
      });

      const successEvent = provider.parseWebhookEvent(
        Buffer.from(JSON.stringify(success))
      );

      const failedEvent = provider.parseWebhookEvent(
        Buffer.from(JSON.stringify(failed))
      );

      expect(successEvent.eventId).not.toBe(failedEvent.eventId);
    });

    it("rejects malformed JSON", () => {
      expect(() => {
        provider.parseWebhookEvent(
          Buffer.from("{invalid json")
        );
      }).toThrow("Malformed webhook body");
    });

    it("rejects a missing payment ID", () => {
      const payload = {
        paymentStatus: "PAYMENT_SUCCESS",
      };

      expect(() => {
        provider.parseWebhookEvent(
          Buffer.from(JSON.stringify(payload))
        );
      }).toThrow("Unrecognized webhook payload");
    });

    it("rejects a missing payment status", () => {
      const payload = {
        id: "maya-payment-003",
      };

      expect(() => {
        provider.parseWebhookEvent(
          Buffer.from(JSON.stringify(payload))
        );
      }).toThrow("Unrecognized webhook payload");
    });
  });
});

describe("Maya Payment Retrieval", () => {
  let provider;
  const originalFetch = global.fetch;

  beforeEach(() => {
    provider = new MayaCheckoutProvider({
      publicKey: "test-public-key",
      secretKey: "test-secret-key",
    });

    global.fetch = jest.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  function mockGatewayResponse(body) {
    global.fetch.mockResolvedValue({
      ok: true,
      text: async () => JSON.stringify(body),
    });
  }

  it("retrieves payment using the current paymentStatus and amount fields", async () => {
    mockGatewayResponse({
      id: "maya-payment-001",
      paymentStatus: "PAYMENT_SUCCESS",
      amount: "500",
      currency: "PHP",
    });

    const result = await provider.retrieveSession(
      "maya-payment-001"
    );

    expect(result).toEqual({
      sessionId: "maya-payment-001",
      status: "paid",
      amount: 50000,
      currency: "PHP",
    });
  });

  it("supports the totalAmount.value response format", async () => {
    mockGatewayResponse({
      id: "maya-payment-002",
      paymentStatus: "PAYMENT_SUCCESS",
      totalAmount: {
        value: "500",
        currency: "PHP",
      },
    });

    const result = await provider.retrieveSession(
      "maya-payment-002"
    );

    expect(result.amount).toBe(50000);
    expect(result.currency).toBe("PHP");
    expect(result.status).toBe("paid");
  });

  it("supports the legacy status and amount fields", async () => {
    mockGatewayResponse({
      id: "maya-payment-003",
      status: "PAYMENT_SUCCESS",
      amount: "250.50",
      currency: "PHP",
    });

    const result = await provider.retrieveSession(
      "maya-payment-003"
    );

    expect(result).toEqual({
      sessionId: "maya-payment-003",
      status: "paid",
      amount: 25050,
      currency: "PHP",
    });
  });

  it("recognizes failed payments", async () => {
    mockGatewayResponse({
      id: "maya-payment-004",
      paymentStatus: "PAYMENT_FAILED",
      amount: "500",
      currency: "PHP",
    });

    const result = await provider.retrieveSession(
      "maya-payment-004"
    );

    expect(result.status).toBe("expired");
  });

  it("rejects a response without payment status", async () => {
    mockGatewayResponse({
      id: "maya-payment-005",
      amount: "500",
      currency: "PHP",
    });

    await expect(
      provider.retrieveSession("maya-payment-005")
    ).rejects.toThrow(
      "Payment status was missing from the gateway response"
    );
  });
});
