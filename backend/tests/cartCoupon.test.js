
process.env.JWT_SECRET = "test-secret-for-jest-only";
process.env.JWT_EXPIRES_IN = "1d";

jest.mock("../src/models/User", () => ({
  findById: jest.fn(),
}));

jest.mock("../src/services/cartService", () => ({
  getCart: jest.fn(),
  addItem: jest.fn(),
  updateItem: jest.fn(),
  removeItem: jest.fn(),
  clearCart: jest.fn(),
}));

jest.mock("../src/services/couponService", () => ({
  previewForCart: jest.fn(),
  listCoupons: jest.fn(),
  createCoupon: jest.fn(),
  updateCoupon: jest.fn(),
  deleteCoupon: jest.fn(),
}));

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");

const User = require("../src/models/User");
const cartService = require("../src/services/cartService");
const couponService = require("../src/services/couponService");

describe("Cart and Coupon APIs", () => {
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

  const bookId = "64f123456789abcdef123458";
  const couponId = "64f123456789abcdef123459";

  const adminToken = jwt.sign(
    { id: adminUser._id, role: "admin" },
    process.env.JWT_SECRET
  );

  const customerToken = jwt.sign(
    { id: customerUser._id, role: "customer" },
    process.env.JWT_SECRET
  );

  beforeEach(() => {
    jest.clearAllMocks();

    User.findById.mockImplementation(async (id) => {
      if (id === adminUser._id) return adminUser;
      if (id === customerUser._id) return customerUser;
      return null;
    });
  });

  describe("Cart", () => {
    it("rejects access without authentication", async () => {
      const response = await request(app)
        .get("/api/v1/cart")
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(cartService.getCart).not.toHaveBeenCalled();
    });

    it("retrieves the authenticated user's cart", async () => {
      cartService.getCart.mockResolvedValue({
        items: [{ book: bookId, quantity: 2 }],
        subtotal: 90000,
        itemCount: 2,
      });

      const response = await request(app)
        .get("/api/v1/cart")
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.itemCount).toBe(2);
      expect(cartService.getCart).toHaveBeenCalledWith(customerUser._id);
    });

    it("adds a book to the cart", async () => {
      cartService.addItem.mockResolvedValue({
        items: [{ book: bookId, quantity: 2 }],
        itemCount: 2,
      });

      const response = await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ bookId, quantity: 2 })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(cartService.addItem).toHaveBeenCalledWith(
        customerUser._id,
        { bookId, quantity: 2 }
      );
    });

    it("rejects an invalid book ID when adding an item", async () => {
      const response = await request(app)
        .post("/api/v1/cart/items")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ bookId: "invalid-id", quantity: 2 })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(cartService.addItem).not.toHaveBeenCalled();
    });

    it("updates a cart item's quantity", async () => {
      cartService.updateItem.mockResolvedValue({
        items: [{ book: bookId, quantity: 3 }],
        itemCount: 3,
      });

      const response = await request(app)
        .patch(`/api/v1/cart/items/${bookId}`)
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ quantity: 3 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(cartService.updateItem).toHaveBeenCalledWith(
        customerUser._id,
        bookId,
        { quantity: 3 }
      );
    });

    it("rejects a quantity above 99", async () => {
      const response = await request(app)
        .patch(`/api/v1/cart/items/${bookId}`)
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ quantity: 100 })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(cartService.updateItem).not.toHaveBeenCalled();
    });

    it("removes an item from the cart", async () => {
      cartService.removeItem.mockResolvedValue({
        items: [],
        itemCount: 0,
      });

      const response = await request(app)
        .delete(`/api/v1/cart/items/${bookId}`)
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(cartService.removeItem).toHaveBeenCalledWith(
        customerUser._id,
        bookId
      );
    });

    it("clears the cart", async () => {
      cartService.clearCart.mockResolvedValue(undefined);

      await request(app)
        .delete("/api/v1/cart")
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(204);

      expect(cartService.clearCart).toHaveBeenCalledWith(customerUser._id);
    });
  });

  describe("Coupons", () => {
    it("validates a coupon for an authenticated user", async () => {
      couponService.previewForCart.mockResolvedValue({
        valid: true,
        code: "SAVE20",
        discount: 200,
      });

      const response = await request(app)
        .post("/api/v1/coupons/validate")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ code: "save20" })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.valid).toBe(true);
      expect(couponService.previewForCart).toHaveBeenCalledWith(
        customerUser._id,
        "SAVE20"
      );
    });

    it("rejects coupon validation without authentication", async () => {
      const response = await request(app)
        .post("/api/v1/coupons/validate")
        .send({ code: "SAVE20" })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(couponService.previewForCart).not.toHaveBeenCalled();
    });

    it("allows an admin to list coupons", async () => {
      couponService.listCoupons.mockResolvedValue([
        { _id: couponId, code: "SAVE20", type: "percentage", value: 20 },
      ]);

      const response = await request(app)
        .get("/api/v1/coupons")
        .set("Authorization", `Bearer ${adminToken}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].code).toBe("SAVE20");
      expect(couponService.listCoupons).toHaveBeenCalledTimes(1);
    });

    it("prevents a customer from listing coupons", async () => {
      const response = await request(app)
        .get("/api/v1/coupons")
        .set("Authorization", `Bearer ${customerToken}`)
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(couponService.listCoupons).not.toHaveBeenCalled();
    });

    it("allows an admin to create a coupon", async () => {
      couponService.createCoupon.mockResolvedValue({
        _id: couponId,
        code: "SAVE20",
        type: "percentage",
        value: 20,
      });

      const response = await request(app)
        .post("/api/v1/coupons")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          code: "save20",
          type: "percentage",
          value: 20,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.code).toBe("SAVE20");
      expect(couponService.createCoupon).toHaveBeenCalledWith(
        expect.objectContaining({
          code: "SAVE20",
          type: "percentage",
          value: 20,
        })
      );
    });

    it("rejects a percentage coupon above 100", async () => {
      const response = await request(app)
        .post("/api/v1/coupons")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          code: "INVALID120",
          type: "percentage",
          value: 120,
        })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(couponService.createCoupon).not.toHaveBeenCalled();
    });

    it("allows an admin to update a coupon", async () => {
      couponService.updateCoupon.mockResolvedValue({
        _id: couponId,
        code: "SAVE30",
        type: "percentage",
        value: 30,
      });

      const response = await request(app)
        .patch(`/api/v1/coupons/${couponId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ code: "save30", value: 30 })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.code).toBe("SAVE30");
      expect(couponService.updateCoupon).toHaveBeenCalledWith(
        couponId,
        expect.objectContaining({ code: "SAVE30", value: 30 })
      );
    });

    it("allows an admin to delete a coupon", async () => {
      couponService.deleteCoupon.mockResolvedValue(undefined);

      await request(app)
        .delete(`/api/v1/coupons/${couponId}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .expect(204);

      expect(couponService.deleteCoupon).toHaveBeenCalledWith(couponId);
    });
  });
});

