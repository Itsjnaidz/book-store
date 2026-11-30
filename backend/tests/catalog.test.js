
process.env.JWT_SECRET = "test-secret-for-jest-only";
process.env.JWT_EXPIRES_IN = "1d";

jest.mock("../src/models/User", () => ({
  findById: jest.fn(),
}));

jest.mock("../src/services/categoryService", () => ({
  listCategories: jest.fn(),
  createCategory: jest.fn(),
  updateCategory: jest.fn(),
  deleteCategory: jest.fn(),
}));

jest.mock("../src/services/bookService", () => ({
  listBooks: jest.fn(),
  getActiveBook: jest.fn(),
  createBook: jest.fn(),
  updateBook: jest.fn(),
  adjustStock: jest.fn(),
  deleteBook: jest.fn(),
  adminList: jest.fn(),
}));

jest.mock("../src/services/preorderService", () => ({
  listUpcoming: jest.fn(),
  report: jest.fn(),
}));

const request = require("supertest");
const jwt = require("jsonwebtoken");
const app = require("../src/app");

const User = require("../src/models/User");
const categoryService = require("../src/services/categoryService");
const bookService = require("../src/services/bookService");

describe("Category and Book APIs", () => {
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

  const categoryId = "64f123456789abcdef123458";
  const bookId = "64f123456789abcdef123459";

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

  describe("Categories", () => {
    it("lists categories publicly", async () => {
      categoryService.listCategories.mockResolvedValue([
        { _id: categoryId, name: "Textbooks" },
      ]);

      const response = await request(app)
        .get("/api/v1/categories")
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe("Textbooks");
    });

    it("allows an admin to create a category", async () => {
      categoryService.createCategory.mockResolvedValue({
        _id: categoryId,
        name: "Reference Books",
      });

      const response = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          name: "Reference Books",
          description: "Reference materials",
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.name).toBe("Reference Books");
      expect(categoryService.createCategory).toHaveBeenCalledTimes(1);
    });

    it("rejects category creation by a customer", async () => {
      const response = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({ name: "Reference Books" })
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(categoryService.createCategory).not.toHaveBeenCalled();
    });

    it("rejects invalid category data", async () => {
      const response = await request(app)
        .post("/api/v1/categories")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({ name: "A" })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(categoryService.createCategory).not.toHaveBeenCalled();
    });
  });

  describe("Books", () => {
    it("lists books publicly with search and pagination parameters", async () => {
      bookService.listBooks.mockResolvedValue({
        books: [{ _id: bookId, title: "Clean Code" }],
        meta: { total: 1, page: 1, limit: 5 },
      });

      const response = await request(app)
        .get("/api/v1/products")
        .query({
          search: "clean",
          sort: "price_asc",
          page: 1,
          limit: 5,
        })
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data[0].title).toBe("Clean Code");
      expect(response.body.meta.total).toBe(1);

      expect(bookService.listBooks).toHaveBeenCalledWith(
        expect.objectContaining({
          search: "clean",
          sort: "price_asc",
        }),
        false
      );
    });

    it("retrieves one active book by ID", async () => {
      bookService.getActiveBook.mockResolvedValue({
        _id: bookId,
        title: "Clean Code",
        price: 45000,
      });

      const response = await request(app)
        .get(`/api/v1/products/${bookId}`)
        .expect(200);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Clean Code");
      expect(bookService.getActiveBook).toHaveBeenCalledWith(bookId);
    });

    it("allows an admin to create a book", async () => {
      bookService.createBook.mockResolvedValue({
        _id: bookId,
        title: "Clean Code",
        author: "Robert Martin",
        price: 45000,
        stock: 10,
      });

      const response = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Clean Code",
          author: "Robert Martin",
          price: 45000,
          stock: 10,
          category: categoryId,
        })
        .expect(201);

      expect(response.body.success).toBe(true);
      expect(response.body.data.title).toBe("Clean Code");
      expect(bookService.createBook).toHaveBeenCalledTimes(1);
      expect(bookService.createBook).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Clean Code",
          price: 45000,
        }),
        adminUser._id
      );
    });

    it("rejects book creation without admin authorization", async () => {
      const response = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${customerToken}`)
        .send({
          title: "Clean Code",
          author: "Robert Martin",
          price: 45000,
          stock: 10,
          category: categoryId,
        })
        .expect(403);

      expect(response.body.success).toBe(false);
      expect(bookService.createBook).not.toHaveBeenCalled();
    });

    it("rejects a book with a negative price", async () => {
      const response = await request(app)
        .post("/api/v1/products")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
          title: "Clean Code",
          author: "Robert Martin",
          price: -100,
          stock: 10,
          category: categoryId,
        })
        .expect(422);

      expect(response.body.success).toBe(false);
      expect(bookService.createBook).not.toHaveBeenCalled();
    });
  });
});

