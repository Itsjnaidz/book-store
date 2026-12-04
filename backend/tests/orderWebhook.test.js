
process.env.JWT_SECRET = "test-secret-for-jest-only";
process.env.JWT_EXPIRES_IN = "1d";

jest.mock("../src/patterns/payment", () => ({
  getPaymentProvider: jest.fn(),
}));

jest.mock("../src/models/User", () => ({
  findById: jest.fn(),
}));

jest.mock("../src/services/checkoutService", () => ({
  checkout: jest.fn(),
}));

jest.mock("../src/services/orderService", () => ({
  listOrders: jest.fn(),
  getMyOrder: jest.fn(),
  cancelMyOrder: jest.fn(),
  getOrderAdmin: jest.fn(),
  updateStatus: jest.fn(),
}));

jest.mock("../src/services/paymentService", () => ({
  startPayment: jest.fn(),
  checkPaymentStatus: jest.fn(),
  adminReconcile: jest.fn(),
}));

jest.mock("../src/services/expiryService", () => ({
  sweepOnce: jest.fn(),
}));

jest.mock("../src/services/webhookService", () => ({
  handle: jest.fn(),
}));

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");

const paymentFactory = require("../src/patterns/payment");
const User = require("../src/models/User");
const checkoutService = require("../src/services/checkoutService");
const orderService = require("../src/services/orderService");
const paymentService = require("../src/services/paymentService");
const expiryService = require("../src/services/expiryService");
const webhookService = require("../src/services/webhookService");

describe("Order and Payment Webhook APIs", () => {
  const adminUser = {
    _id: "64f123456789abcdef123456",
    name: "Test Admin",
    email: "admin@example.com",
    role: "admin",
  };

  const customerUser = {
    _id: "64f123456789abcdef123457",
    name: "Test Customer",
    email: "customer@example.com",
    role: "customer",
  };

  const orderId = "64f123456789abcdef123458";

  const adminToken = jwt.sign(
    { id: adminUser._id, role: "admin" },
    process.env.JWT_SECRET
  );

  const customerToken = jwt.sign(
    { id: customerUser._id, role: "customer" },
    process.env.JWT_SECRET
  );

  const shipping = {
    fullName: "Test Customer",
    phone: "+639171234567",
    address: "123 Test Street",
    city: "General Santos",
    postalCode: "9500",
  };

  beforeEach(() => {
    jest.clearAllMocks();

  paymentFactory.getPaymentProvider.mockReturnValue({
  name: "paymongo",
});

    User.findById.mockImplementation(async (id) => {
      if (id === adminUser._id) return adminUser;
      if (id === customerUser._id) return customerUser;
      return null;
    });
  });

  describe("Customer Order APIs", () => {
    it("rejects order access without authentication", async () => {
      const response = await request(app)
        .get("/api/v1/orders")
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(orderService.listOrders).not.toHaveBeenCalled();
    });

    it("lists the authenticated customer's orders", async () => {
      orderService.listOrders.mockResolvedValue({
        orders: [{ _id: orderId, status: "processing" }],
        meta: { page: 1, limit: 10, total: 1 },
      });

      const response = await request(app)
        .get("/api/v1/orders?page=1&limit=10")
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(orderService.listOrders).toHaveBeenCalledWith(
        expect.objectContaining({ page: "1", limit: "10" }),
        customerUser._id
      );
    });

    it("gets one of the customer's orders", async () => {
      orderService.getMyOrder.mockResolvedValue({
        _id: orderId,
        status: "processing",
      });

      const response = await request(app)
        .get(`/api/v1/orders/${orderId}`)
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(orderId);
      expect(orderService.getMyOrder).toHaveBeenCalledWith(
        orderId,
        customerUser._id
      );
    });

    it("cancels the authenticated customer's order", async () => {
      orderService.cancelMyOrder.mockResolvedValue({
        _id: orderId,
        status: "cancelled",
      });

      const response = await request(app)
        .post(`/api/v1/orders/${orderId}/cancel`)
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("cancelled");
      expect(orderService.cancelMyOrder).toHaveBeenCalledWith(
        orderId,
        customerUser._id
      );
    });
  });

  describe("Checkout", () => {
    it("creates an order with a valid checkout request", async () => {
      checkoutService.checkout.mockResolvedValue({
        order: { _id: orderId, status: "pending" },
        created: true,
      });

      const response = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${customerToken}`)
        .set("Idempotency-Key", "checkout-test-001")
        .send({ shipping })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(orderId);
      expect(checkoutService.checkout).toHaveBeenCalledWith(
        customerUser._id,
        { shipping },
        "checkout-test-001"
      );
    });

    it("returns an existing order for an idempotent checkout", async () => {
      checkoutService.checkout.mockResolvedValue({
        order: { _id: orderId, status: "pending" },
        created: false,
      });

      const response = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${customerToken}`)
        .set("Idempotency-Key", "checkout-test-001")
        .send({ shipping })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(orderId);
    });

    it("rejects checkout without an Idempotency-Key", async () => {
      const response = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ shipping })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe("IDEMPOTENCY_KEY_REQUIRED");
      expect(checkoutService.checkout).not.toHaveBeenCalled();
    });

    it("rejects checkout with invalid shipping details", async () => {
      const response = await request(app)
        .post("/api/v1/orders")
        .set("Authorization", `Bearer ${customerToken}`)
        .set("Idempotency-Key", "checkout-test-002")
        .send({
          shipping: {
            fullName: "A",
            phone: "invalid",
            address: "123",
            city: "",
          },
        })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(checkoutService.checkout).not.toHaveBeenCalled();
    });

    it("rejects checkout without authentication", async () => {
      const response = await request(app)
        .post("/api/v1/orders")
        .set("Idempotency-Key", "checkout-test-003")
        .send({ shipping })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(checkoutService.checkout).not.toHaveBeenCalled();
    });
  });

  describe("Admin Order APIs", () => {
    it("allows an admin to list all orders", async () => {
      orderService.listOrders.mockResolvedValue({
        orders: [{ _id: orderId, status: "processing" }],
        meta: { page: 1, limit: 10, total: 1 },
      });

      const response = await request(app)
        .get("/api/v1/orders/admin/list")
        .set("Authorization", `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(orderService.listOrders).toHaveBeenCalledWith({});
    });

    it("prevents a customer from listing all orders", async () => {
      const response = await request(app)
        .get("/api/v1/orders/admin/list")
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(orderService.listOrders).not.toHaveBeenCalled();
    });

    it("allows an admin to retrieve any order", async () => {
      orderService.getOrderAdmin.mockResolvedValue({
        _id: orderId,
        status: "processing",
      });

      const response = await request(app)
        .get(`/api/v1/orders/admin/${orderId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data._id).toBe(orderId);
      expect(orderService.getOrderAdmin).toHaveBeenCalledWith(orderId);
    });

    it("allows an admin to update an order status", async () => {
      orderService.updateStatus.mockResolvedValue({
        _id: orderId,
        status: "shipped",
      });

      const response = await request(app)
        .patch(`/api/v1/orders/${orderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "shipped", note: "Package dispatched" })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe("shipped");
      expect(orderService.updateStatus).toHaveBeenCalledWith(
        orderId,
        { status: "shipped", note: "Package dispatched" },
        adminUser._id
      );
    });

    it("rejects an invalid admin order status", async () => {
      const response = await request(app)
        .patch(`/api/v1/orders/${orderId}/status`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ status: "paid" })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(orderService.updateStatus).not.toHaveBeenCalled();
    });

    it("allows an admin to reconcile an order payment", async () => {
      paymentService.adminReconcile.mockResolvedValue({
        orderId,
        reconciled: true,
      });

      const response = await request(app)
        .post(`/api/v1/orders/admin/${orderId}/reconcile`)
        .set("Authorization", `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.reconciled).toBe(true);
      expect(paymentService.adminReconcile).toHaveBeenCalledWith(
        orderId,
        adminUser._id
      );
    });

    it("allows an admin to run the order expiry sweep", async () => {
      expiryService.sweepOnce.mockResolvedValue({
        processed: 2,
      });

      const response = await request(app)
        .post("/api/v1/orders/admin/sweep")
        .set("Authorization", `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.processed).toBe(2);
      expect(expiryService.sweepOnce).toHaveBeenCalledTimes(1);
    });
  });

  describe("Payment Webhook", () => {
    it("passes the raw request body and signature to the webhook service", async () => {
      const payload = Buffer.from(
        JSON.stringify({ event: "payment.paid", data: { id: "pay_test_001" } })
      );

      webhookService.handle.mockResolvedValue({
        received: true,
        processed: true,
      });

      const response = await request(app)
        .post("/api/v1/webhooks/payment")
        .set("Content-Type", "application/octet-stream")
        .set("Paymongo-Signature", "test-signature")
        .send(payload)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.processed).toBe(true);

      expect(webhookService.handle).toHaveBeenCalledWith(
        expect.any(Buffer),
        "test-signature"
      );

      const receivedBody = webhookService.handle.mock.calls[0][0];
      expect(receivedBody.toString()).toBe(payload.toString());
    });
  });
});
