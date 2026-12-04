const request = require("supertest");
const app = require("../../src/app");
const UserRepository = require("../../src/repositories/userRepository");
const AuthRepository = require("../../src/repositories/authRepository");
const SessionRepository = require("../../src/repositories/sessionRepository");
const SettingsRepository = require("../../src/repositories/settingsRepository");
const TokenService = require("../../src/services/tokenService");
const CsrfSecurity = require("../../src/security/csrf");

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

// 3. Mock Repositories to isolate database dependency and execute supertest in-memory
jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/authRepository");
jest.mock("../../src/repositories/sessionRepository");
jest.mock("../../src/repositories/settingsRepository");

describe("INT-AUTH: Full End-to-End Authentication Journey Integration Tests", () => {
  let anonCsrfToken;
  let anonCsrfCookie;
  let loggedInCsrfToken;
  let loggedInCsrfCookie;

  const mockUserId = "507f1f77bcf86cd799439011";
  const mockSessionId = "507f1f77bcf86cd799439099";

  const mockUser = {
    _id: mockUserId,
    name: "Alex Mercer",
    username: "alexmercer",
    email: "alex@example.com",
    role: "user",
    isActive: true,
    isEmailVerified: true,
    isDeleted: false,
    failedLoginAttempts: 0,
    lockUntil: null,
    isLocked: jest.fn().mockReturnValue(false),
    isPasswordCorrect: jest.fn().mockResolvedValue(true),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockSession = {
    _id: mockSessionId,
    userId: mockUserId,
    deviceId: "device-uuid-1234",
    deviceName: "Chrome on Windows",
    isValid: true,
    isRevoked: false,
    tokenFamily: "family-uuid-1234",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    isExpired: jest.fn().mockReturnValue(false),
  };

  beforeAll(async () => {
    // Obtain CSRF double-submit token & cookie from public bootstrap endpoint
    const res = await request(app).get("/api/v1/csrf-token");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.csrfToken).toBeDefined();

    anonCsrfToken = res.body.data.csrfToken;
    anonCsrfCookie = res.headers["set-cookie"];
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. User Registration Flow (POST /api/v1/auth/register)", () => {
    it("should successfully register an unverified user and dispatch an OTP record", async () => {
      UserRepository.findByEmail.mockResolvedValue(null);
      UserRepository.findByUsername.mockResolvedValue(null);
      UserRepository.createUser.mockResolvedValue({
        ...mockUser,
        isEmailVerified: false,
      });
      SettingsRepository.createDefaultSettings.mockResolvedValue(true);
      AuthRepository.createOtp.mockResolvedValue(true);

      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", anonCsrfToken)
        .set("Cookie", anonCsrfCookie)
        .send({
          name: "Alex Mercer",
          username: "alexmercer",
          email: "alex@example.com",
          password: "SecurePass123!",
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe("alex@example.com");
      expect(res.body.data.user.username).toBe("alexmercer");
      expect(UserRepository.createUser).toHaveBeenCalledTimes(1);
      expect(AuthRepository.createOtp).toHaveBeenCalledTimes(1);
    });

    it("should reject duplicate registration with 409 Conflict", async () => {
      UserRepository.findByEmail.mockResolvedValue(mockUser);

      const res = await request(app)
        .post("/api/v1/auth/register")
        .set("x-csrf-token", anonCsrfToken)
        .set("Cookie", anonCsrfCookie)
        .send({
          name: "Alex Mercer",
          username: "alexmercer",
          email: "alex@example.com",
          password: "SecurePass123!",
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.errorCode).toBe("EMAIL_ALREADY_EXISTS");
    });
  });

  describe("2. Email Verification Flow (POST /api/v1/auth/verify-email)", () => {
    it("should verify email when valid 6-digit OTP is supplied", async () => {
      const mockOtpRecord = {
        _id: "507f1f77bcf86cd799439055",
        email: "alex@example.com",
        isValid: jest.fn().mockReturnValue(true),
        isOtpCorrect: jest.fn().mockResolvedValue(true),
      };

      AuthRepository.findLatestOtp.mockResolvedValue(mockOtpRecord);
      AuthRepository.markOtpAsUsed.mockResolvedValue(true);
      AuthRepository.updateEmailVerificationStatus.mockResolvedValue({
        ...mockUser,
        isEmailVerified: true,
      });
      SessionRepository.findCurrentSession.mockResolvedValue(null);
      SessionRepository.countActiveSessions.mockResolvedValue(0);
      SessionRepository.createSession.mockResolvedValue(mockSession);

      const res = await request(app)
        .post("/api/v1/auth/verify-email")
        .set("x-csrf-token", anonCsrfToken)
        .set("Cookie", anonCsrfCookie)
        .send({
          email: "alex@example.com",
          otp: "123456",
          purpose: "EMAIL_VERIFICATION",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(AuthRepository.markOtpAsUsed).toHaveBeenCalledWith(mockOtpRecord._id);
      expect(AuthRepository.updateEmailVerificationStatus).toHaveBeenCalledWith("alex@example.com");
    });
  });

  describe("3. Login & Session Generation Flow (POST /api/v1/auth/login)", () => {
    it("should authenticate verified user, set refresh cookie, and return access token", async () => {
      UserRepository.findForLogin.mockResolvedValue(mockUser);
      AuthRepository.recordSuccessfulLogin.mockResolvedValue(true);
      SessionRepository.findCurrentSession.mockResolvedValue(null);
      SessionRepository.countActiveSessions.mockResolvedValue(1);
      SessionRepository.createSession.mockResolvedValue(mockSession);

      const res = await request(app)
        .post("/api/v1/auth/login")
        .set("x-csrf-token", anonCsrfToken)
        .set("Cookie", anonCsrfCookie)
        .send({
          identifier: "alex@example.com",
          password: "SecurePassword123!",
          deviceId: "device-uuid-1234",
          deviceName: "Chrome on Windows",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.tokens.accessToken).toBeDefined();
      expect(res.body.data.user.email).toBe("alex@example.com");
      expect(SessionRepository.createSession).toHaveBeenCalledTimes(1);

      // Save session-bound CSRF token & cookie for subsequent authenticated tests
      loggedInCsrfToken = res.body.data.csrfToken;
      loggedInCsrfCookie = res.headers["set-cookie"];
    });

    it("should reject login with 401 when password does not match", async () => {
      const invalidPassUser = {
        ...mockUser,
        isPasswordCorrect: jest.fn().mockResolvedValue(false),
      };
      UserRepository.findForLogin.mockResolvedValue(invalidPassUser);
      AuthRepository.incrementFailedLoginAttempts.mockResolvedValue(invalidPassUser);

      const res = await request(app)
        .post("/api/v1/auth/login")
        .set("x-csrf-token", anonCsrfToken)
        .set("Cookie", anonCsrfCookie)
        .send({
          identifier: "alex@example.com",
          password: "WrongPassword!",
          deviceId: "device-uuid-1234",
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.errorCode).toBe("INVALID_CREDENTIALS");
    });
  });

  describe("4. Authenticated Context Verification (GET /api/v1/auth/me)", () => {
    it("should retrieve user profile when valid Bearer token is provided", async () => {
      const tokens = TokenService.generateAuthTokens(mockUser, "device-uuid-1234");
      UserRepository.findById.mockResolvedValue(mockUser);
      SessionRepository.findCurrentSession.mockResolvedValue(mockSession);

      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("Authorization", `Bearer ${tokens.accessToken}`)
        .set("x-device-id", "device-uuid-1234");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.email).toBe("alex@example.com");
    });

    it("should reject unauthenticated request with 401 Unauthorized", async () => {
      const res = await request(app).get("/api/v1/auth/me");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe("5. Refresh Token Rotation (POST /api/v1/auth/refresh-token)", () => {
    it("should rotate tokens and return a fresh access token", async () => {
      const tokens = TokenService.generateAuthTokens(mockUser, "device-uuid-1234");
      const hashedRefresh = TokenService.hashToken(tokens.refreshToken);

      SessionRepository.findSessionByToken.mockResolvedValue({
        ...mockSession,
        refreshTokenHash: hashedRefresh,
      });
      UserRepository.findById.mockResolvedValue(mockUser);
      SessionRepository.updateSession.mockResolvedValue(mockSession);

      const res = await request(app)
        .post("/api/v1/auth/refresh-token")
        .set("x-csrf-token", loggedInCsrfToken || anonCsrfToken)
        .set("Cookie", loggedInCsrfCookie || anonCsrfCookie)
        .send({
          refreshToken: tokens.refreshToken,
          deviceId: "device-uuid-1234",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.accessToken).toBeDefined();
      expect(SessionRepository.updateSession).toHaveBeenCalledTimes(1);
    });
  });

  describe("6. Session Termination & Logout (POST /api/v1/auth/logout)", () => {
    it("should successfully logout device and revoke session", async () => {
      const tokens = TokenService.generateAuthTokens(mockUser, "device-uuid-1234");
      UserRepository.findById.mockResolvedValue(mockUser);
      SessionRepository.findCurrentSession.mockResolvedValue(mockSession);
      SessionRepository.findSessionById.mockResolvedValue(mockSession);
      SessionRepository.deleteSession.mockResolvedValue(mockSession);

      const res = await request(app)
        .post("/api/v1/auth/logout")
        .set("Authorization", `Bearer ${tokens.accessToken}`)
        .set("x-csrf-token", loggedInCsrfToken || anonCsrfToken)
        .set("Cookie", loggedInCsrfCookie || anonCsrfCookie)
        .send({
          deviceId: "device-uuid-1234",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(SessionRepository.deleteSession).toHaveBeenCalledTimes(1);
    });

    it("should logout all devices on panic button (POST /api/v1/auth/logout-all)", async () => {
      const tokens = TokenService.generateAuthTokens(mockUser, "device-uuid-1234");
      UserRepository.findById.mockResolvedValue(mockUser);
      SessionRepository.findCurrentSession.mockResolvedValue(mockSession);
      SessionRepository.deleteAllSessions.mockResolvedValue({ acknowledged: true, modifiedCount: 1 });

      const res = await request(app)
        .post("/api/v1/auth/logout-all")
        .set("Authorization", `Bearer ${tokens.accessToken}`)
        .set("x-csrf-token", loggedInCsrfToken || anonCsrfToken)
        .set("Cookie", loggedInCsrfCookie || anonCsrfCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(SessionRepository.deleteAllSessions).toHaveBeenCalledWith(mockUserId);
    });
  });
});

