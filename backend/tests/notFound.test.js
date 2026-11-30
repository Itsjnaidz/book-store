const request = require("supertest");
const app = require("../src/app");

describe("Unknown API routes", () => {
  it("should return 404 for an unknown route", async () => {
    const response = await request(app)
      .get("/api/v1/unknown-route")
      .expect(404);

    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expect(response.body.requestId).toBeDefined();
  });
});