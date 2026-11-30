const request = require("supertest");
const app = require("../src/app");

describe("GET /api/v1/health", () => {
  it("should return API health status successfully", async () => {
    const response = await request(app)
      .get("/api/v1/health")
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      data: {
        status: "ok",
      },
    });
  });
});