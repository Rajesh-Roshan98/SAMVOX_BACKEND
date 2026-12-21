const request = require("supertest");
const app = require("../../src/app");
const UserRepository = require("../../src/repositories/userRepository");
const AuthRepository = require("../../src/repositories/authRepository");
const SessionRepository = require("../../src/repositories/sessionRepository");
const SettingsRepository = require("../../src/repositories/settingsRepository");
const { STATUS_CODES, ERROR_CODES } = require("../../src/constants");

// 1. Mock DB connection to satisfy authMiddleware circuit breaker
jest.mock("../../src/config/dbConnect", () => ({
  getDBStatus: jest.fn().mockReturnValue(true),
  connectDB: jest.fn().mockResolvedValue(true),
  disconnectDB: jest.fn().mockResolvedValue(true),
}));

// 2. Mock Redis Cache Service
jest.mock("../../src/services/cacheService", () => ({
  isTokenBlacklisted: jest.fn().mockResolvedValue(false),
  blacklistToken: jest.fn().mockResolvedValue(true),
  checkOtpCooldown: jest.fn().mockResolvedValue(true),
  setOtpCooldown: jest.fn().mockResolvedValue(true),
}));

// 3. Mock Repositories
jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/authRepository");
jest.mock("../../src/repositories/sessionRepository");
jest.mock("../../src/repositories/settingsRepository");

describe("E2E-AUTH: Frontend-to-Backend 6 Problems Contract Verification", () => {
  let csrfToken;
  let csrfCookie;

  beforeAll(async () => {
    const csrfRes = await request(app).get("/api/v1/csrf-token");
    csrfToken = csrfRes.body.data.csrfToken;
    csrfCookie = csrfRes.headers["set-cookie"];
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================
  // PROBLEM 1: Strict Email Verification across API Gateway
  // ============================================================
  describe("Problem 1: Strict Email Validation via API", () => {
    it("rejects registration with fake generic domain (abc@abc.abc) with HTTP 400", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          name: "Test User",
          username: "testuser",
          email: "abc@abc.abc",
          password: "SecurePass123!",
        });

      expect(res.status).toBe(STATUS_CODES.BAD_REQUEST);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain(
        "Please check the highlighted fields and try again."
      );
    });

    it("accepts registration with strict valid domain", async () => {
      UserRepository.findByEmail.mockResolvedValue(null);
      UserRepository.findByUsername.mockResolvedValue(null);
      UserRepository.createUser.mockResolvedValue({
        _id: "user123",
        name: "Test User",
        username: "testuser",
        email: "test@samvox.io",
      });
      SettingsRepository.createDefaultSettings.mockResolvedValue(true);
      AuthRepository.createOtp.mockResolvedValue(true);

      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          name: "Test User",
          username: "testuser",
          email: "test@samvox.io",
          password: "SecurePass123!",
        });

      expect(res.status).toBe(STATUS_CODES.CREATED);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe("test@samvox.io");
    });

    it("rejects registration when Full Name is missing with HTTP 400", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          email: "test@samvox.io",
          password: "SecurePass123!",
        });

      expect(res.status).toBe(STATUS_CODES.BAD_REQUEST);
      expect(res.body.message).toContain(
        "Please check the highlighted fields and try again."
      );
    });

    it("accepts registration with Full Name and NO username (WhatsApp style)", async () => {
      UserRepository.findByEmail.mockResolvedValue(null);
      UserRepository.createUser.mockResolvedValue({
        _id: "user456",
        name: "Rajesh Roshan",
        email: "rajesh@samvox.io",
      });
      SettingsRepository.createDefaultSettings.mockResolvedValue(true);
      AuthRepository.createOtp.mockResolvedValue(true);

      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          name: "Rajesh Roshan",
          email: "rajesh@samvox.io",
          password: "SecurePass123!",
        });

      expect(res.status).toBe(STATUS_CODES.CREATED);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.name).toBe("Rajesh Roshan");
      expect(res.body.data.user.email).toBe("rajesh@samvox.io");
    });
  });

  // ============================================================
  // PROBLEM 2: Password Complexity (8-16 chars, mix of alphabet, numbers, special char)
  // ============================================================
  describe("Problem 2: Password Complexity Bounds via API", () => {
    it("rejects password exceeding 16 characters with HTTP 400", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          name: "Test User",
          username: "testuser",
          email: "user@example.com",
          password: "ThisPasswordIsWayTooLong123!", // > 16 chars
        });

      expect(res.status).toBe(STATUS_CODES.BAD_REQUEST);
      expect(res.body.success).toBe(false);
    });

    it("rejects password missing special characters with HTTP 400", async () => {
      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          name: "Test User",
          username: "testuser",
          email: "user@example.com",
          password: "Password12345678", // no special char
        });

      expect(res.status).toBe(STATUS_CODES.BAD_REQUEST);
      expect(res.body.success).toBe(false);
    });
  });

  // ============================================================
  // PROBLEM 3: Forgot Password User Existence Check
  // ============================================================
  describe("Problem 3: Forgot Password User Existence Check via API", () => {
    it("rejects unregistered email upfront with HTTP 404 and does NOT dispatch OTP", async () => {
      UserRepository.findByEmail.mockResolvedValue(null);

      const res = await request(app)
        .post("/api/v1/auth/forgot-password")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({ email: "unregistered@example.com" });

      expect(res.status).toBe(STATUS_CODES.NOT_FOUND);
      expect(res.body.errorCode).toBe(ERROR_CODES.USER_001);
      expect(res.body.message).toBe("No account is registered with this email address.");
      expect(AuthRepository.createOtp).not.toHaveBeenCalled();
    });

    it("dispatches OTP when email is registered with HTTP 200", async () => {
      UserRepository.findByEmail.mockResolvedValue({
        _id: "user123",
        email: "registered@example.com",
        isActive: true,
      });
      AuthRepository.deleteOtpsByEmailAndPurpose.mockResolvedValue(true);
      AuthRepository.createOtp.mockResolvedValue(true);

      const res = await request(app)
        .post("/api/v1/auth/forgot-password")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({ email: "registered@example.com" });

      expect(res.status).toBe(STATUS_CODES.OK);
      expect(res.body.success).toBe(true);
      expect(AuthRepository.createOtp).toHaveBeenCalledTimes(1);
    });
  });

  // ============================================================
  // PROBLEM 4: Granular OTP Diagnostics
  // ============================================================
  describe("Problem 4: Granular OTP Diagnostics via API", () => {
    it("returns AUTH_010 when OTP has expired", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp123",
        isUsed: false,
        expiresAt: new Date(Date.now() - 60000), // Expired in past
        attempts: 0,
      });

      const res = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({ email: "user@example.com", otp: "123456", purpose: "PASSWORD_RESET" });

      expect(res.status).toBe(STATUS_CODES.BAD_REQUEST);
      expect(res.body.errorCode).toBe(ERROR_CODES.AUTH_010);
      expect(res.body.message).toBe("The verification code has expired. Please request a new code.");
    });

    it("returns AUTH_009 when OTP is already used", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp123",
        isUsed: true,
        expiresAt: new Date(Date.now() + 60000),
      });

      const res = await request(app)
        .post("/api/v1/auth/verify-reset-otp")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({ email: "user@example.com", otp: "123456", purpose: "PASSWORD_RESET" });

      expect(res.status).toBe(STATUS_CODES.BAD_REQUEST);
      expect(res.body.message).toContain("already been used");
    });
  });

  // ============================================================
  // PROBLEM 5: Old Password Reuse Prevention
  // ============================================================
  describe("Problem 5: Old Password Reuse Prevention via API", () => {
    it("rejects new password matching current password with HTTP 400 AUTH_023", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp123",
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
        attempts: 0,
        isOtpCorrect: jest.fn().mockResolvedValue(true),
      });
      AuthRepository.markOtpAsUsed.mockResolvedValue(true);

      const mockUser = {
        _id: "user123",
        email: "user@example.com",
        isPasswordCorrect: jest.fn().mockResolvedValue(true), // Password match -> old password reused!
      };
      UserRepository.findByEmail.mockResolvedValue(mockUser);

      const res = await request(app)
        .post("/api/v1/auth/reset-password")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          email: "user@example.com",
          otp: "123456",
          newPassword: "SamePassword123!",
        });

      expect(res.status).toBe(STATUS_CODES.BAD_REQUEST);
      expect(res.body.errorCode).toBe(ERROR_CODES.AUTH_023);
      expect(res.body.message).toContain("cannot be the same as your previous password");
      expect(AuthRepository.updatePassword).not.toHaveBeenCalled();
    });
  });

  // ============================================================
  // PROBLEM 6: Strict Login Verification
  // ============================================================
  describe("Problem 6: Strict Login Verification via API", () => {
    it("rejects unverified email with HTTP 403 AUTH_008", async () => {
      UserRepository.findForLogin.mockResolvedValue({
        _id: "user123",
        email: "unverified@example.com",
        isLocked: jest.fn().mockReturnValue(false),
        isActive: true,
        isPasswordCorrect: jest.fn().mockResolvedValue(true),
        isEmailVerified: false, // Not verified!
      });

      const res = await request(app)
        .post("/api/v1/auth/login")
        .set("x-csrf-token", csrfToken)
        .set("Cookie", csrfCookie)
        .send({
          identifier: "unverified@example.com",
          password: "SecurePass123!",
          deviceId: "device-uuid-1234",
        });

      expect(res.status).toBe(STATUS_CODES.FORBIDDEN);
      expect(res.body.errorCode).toBe(ERROR_CODES.AUTH_008);
      expect(res.body.message).toContain("Please verify your email first");
    });
  });
});
