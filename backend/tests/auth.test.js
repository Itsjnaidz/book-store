
process.env.JWT_SECRET = "test-secret-for-jest-only";
process.env.JWT_EXPIRES_IN = "1d";

jest.mock("../src/models/User", () => ({
  findOne: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
}));

const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const app = require("../src/app");
const User = require("../src/models/User");

describe("Authentication API", () => {
  const testUser = {
    _id: "64f123456789abcdef123456",
    name: "Test User",
    email: "test@example.com",
    role: "customer",
  };

  const password = "SecurePass123";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("POST /api/v1/auth/register", () => {
    it("registers a new customer and returns a token", async () => {
      User.findOne.mockResolvedValue(null);
      User.create.mockImplementation(async (data) => ({
        ...testUser,
        ...data,
        _id: testUser._id,
        role: "customer",
      }));

      const response = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: testUser.name,
          email: testUser.email,
          password,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBeTruthy();
      expect(response.body.data.user.email).toBe(testUser.email);
      expect(response.body.data.user.role).toBe("customer");
      expect(response.body.data.user.password).toBeUndefined();
      expect(User.create).toHaveBeenCalledTimes(1);
    });

    it("rejects an already registered email", async () => {
      User.findOne.mockResolvedValue(testUser);

      const response = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: testUser.name,
          email: testUser.email,
          password,
        })
        .expect(409);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe("EMAIL_EXISTS");
      expect(User.create).not.toHaveBeenCalled();
    });

    it("rejects invalid registration data", async () => {
      const response = await request(app)
        .post("/api/v1/auth/register")
        .send({
          name: "A",
          email: "not-an-email",
          password: "123",
        })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(User.create).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/v1/auth/login", () => {
    it("logs in with correct credentials", async () => {
      const hashedPassword = await bcrypt.hash(password, 10);

      User.findOne.mockReturnValue({
        select: jest.fn().mockResolvedValue({
          ...testUser,
          password: hashedPassword,
        }),
      });

      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: testUser.email,
          password,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.token).toBeTruthy();
      expect(response.body.data.user.email).toBe(testUser.email);
      expect(response.body.data.user.password).toBeUndefined();
    });

    it("rejects incorrect credentials", async () => {
      const hashedPassword = await bcrypt.hash(password, 10);

      User.findOne.mockReturnValue({
        select: jest.fn().mockResolvedValue({
          ...testUser,
          password: hashedPassword,
        }),
      });

      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: testUser.email,
          password: "WrongPassword123",
        })
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
    });

    it("rejects invalid login input", async () => {
      const response = await request(app)
        .post("/api/v1/auth/login")
        .send({
          email: "invalid-email",
          password: "",
        })
        .expect(422);

      expect(response.body.success).toBe(false);
    });
  });

  describe("GET /api/v1/auth/me", () => {
    it("rejects requests without an access token", async () => {
      const response = await request(app)
        .get("/api/v1/auth/me")
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("returns the authenticated user's profile", async () => {
      const token = jwt.sign(
        { id: testUser._id, role: testUser.role },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
      );

      User.findById.mockResolvedValue(testUser);

      const response = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${token}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.email).toBe(testUser.email);
      expect(response.body.data.name).toBe(testUser.name);
      expect(response.body.data.role).toBe("customer");
    });

    it("rejects an invalid access token", async () => {
      const response = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", "Bearer invalid-token")
        .expect(401);

      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe("INVALID_TOKEN");
    });
  });
});
