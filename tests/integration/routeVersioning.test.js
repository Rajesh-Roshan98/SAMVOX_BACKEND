const request = require("supertest");
const app = require("../../src/app");

describe("API Versioning & Route Standardization Integration Tests", () => {
  let csrfToken;
  let csrfCookie;

  beforeAll(async () => {
    // Obtain CSRF token from canonical v1 bootstrap endpoint
    const res = await request(app).get("/api/v1/csrf-token");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.csrfToken).toBeDefined();

    csrfToken = res.body.data.csrfToken;
    csrfCookie = res.headers["set-cookie"];
  });

  describe("1. Canonical v1 Routes Accessibility (PASS - Non-404)", () => {
    it("should reach POST /api/v1/uploads/avatar (route exists, returns non-404)", async () => {
      const res = await request(app)
        .post("/api/v1/uploads/avatar")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie);

      expect(res.status).not.toBe(404);
    });

    it("should reach POST /api/v1/auth/login (route exists, returns validation or business status, non-404)", async () => {
      const res = await request(app)
        .post("/api/v1/auth/login")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({});

      expect(res.status).not.toBe(404);
      // Fails validation because body is empty, proving route and controller/middleware are reached
      expect([400, 422, 503]).toContain(res.status);
    });

    it("should reach /api/v1/messages (route exists, returns non-404)", async () => {
      const res = await request(app)
        .post("/api/v1/messages")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({});

      expect(res.status).not.toBe(404);
    });

    it("should reach GET /api/v1/csrf-token with 200 OK", async () => {
      const res = await request(app).get("/api/v1/csrf-token");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.csrfToken).toBeDefined();
    });
  });

  describe("2. Legacy, Unversioned & Singular Route Blocking (FAIL - Strictly 404)", () => {
    it("should return 404 for unversioned singular upload: POST /api/upload/avatar", async () => {
      const res = await request(app)
        .post("/api/upload/avatar")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie);

      expect(res.status).toBe(404);
    });

    it("should return 404 for versioned singular upload: POST /api/v1/upload/avatar", async () => {
      const res = await request(app)
        .post("/api/v1/upload/avatar")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie);

      expect(res.status).toBe(404);
    });

    it("should return 404 for unversioned auth: POST /api/auth/login", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({});

      expect(res.status).toBe(404);
    });

    it("should return 404 for unversioned messages: POST /api/messages", async () => {
      const res = await request(app)
        .post("/api/messages")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({});

      expect(res.status).toBe(404);
    });

    it("should return 404 for unversioned messages: GET /api/messages", async () => {
      const res = await request(app)
        .get("/api/messages")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie);

      expect(res.status).toBe(404);
    });

    it("should return 404 for legacy unversioned CSRF endpoint: GET /api/csrf-token", async () => {
      const res = await request(app).get("/api/csrf-token");
      expect(res.status).toBe(404);
    });
  });
});
