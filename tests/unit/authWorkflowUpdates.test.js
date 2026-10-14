/**
 * Unit Test Suite: 6 Auth Workflow Updates
 * Verifies email regex, password complexity, forgot password existence check,
 * OTP expiration/validity diagnostics, old password reuse prevention, and login checks.
 */

const authValidation = require("../../src/validations/authValidation");
const AuthService = require("../../src/services/authService");
const UserRepository = require("../../src/repositories/userRepository");
const AuthRepository = require("../../src/repositories/authRepository");
const CacheService = require("../../src/services/cacheService");
const SessionService = require("../../src/services/sessionService");
const ApiError = require("../../src/utils/ApiError");
const { STATUS_CODES, ERROR_CODES } = require("../../src/constants");

// Mock repositories and external services
jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/authRepository");
jest.mock("../../src/repositories/sessionRepository");
jest.mock("../../src/repositories/settingsRepository");
jest.mock("../../src/services/cacheService");
jest.mock("../../src/services/sessionService");
jest.mock("../../src/services/tokenService", () => ({
  generateAuthTokens: jest.fn(() => ({
    accessToken: "mock.access.token",
    refreshToken: "mock.refresh.token",
  })),
  hashToken: jest.fn(() => "hashed_refresh_token"),
}));
jest.mock("../../src/events/eventBus", () => ({
  emit: jest.fn(),
}));

describe("Auth Workflow Updates — 6 Problems Verification", () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================
  // PROBLEM 1: Strict Email Regex Verification
  // ============================================================
  describe("Problem 1: Strict Email Validation", () => {
    const validEmails = [
      "user@example.com",
      "john.doe@company.org",
      "support@samvox.net",
      "student@university.edu",
      "dev@startup.io",
      "admin@portal.co.in",
    ];

    const invalidEmails = [
      "abc@abc.abc", // generic/unrecognized fake domain
      "plainaddress",
      "@missinguser.com",
      "missingdomain@",
      "user@domain",
      "user@domain.c", // TLD too short (<2 chars)
      "user@@domain.com",
    ];

    test.each(validEmails)("accepts valid email: %s", (email) => {
      const { error } = authValidation.forgotPassword.validate({ email });
      expect(error).toBeUndefined();
    });

    test.each(invalidEmails)("rejects invalid/fake email: %s", (email) => {
      const { error } = authValidation.forgotPassword.validate({ email });
      expect(error).toBeDefined();
      expect(error.details[0].message).toMatch(/valid email address/i);
    });
  });

  // ============================================================
  // PROBLEM 2: Password Complexity & Length (8-16 chars, mix)
  // ============================================================
  describe("Problem 2: Password Complexity (8-16 chars, mix of alphabet, number, special char)", () => {
    const validPasswords = [
      "Password123!",
      "Secure#2026",
      "Abcdef1@",
      "Xy9$kL2mQ",
      "P@ssw0rd16Chars!",
    ];

    const invalidPasswords = [
      "short1!", // < 8 characters (7 chars)
      "ThisIsWayTooLongPassword123!@", // > 16 characters (29 chars)
      "passwordwithoutnumbers!", // No number
      "PASSWORDWITHOUTNUMBERS!", // No number
      "Password12345678", // No special character
      "1234567890!@#$%", // No alphabet
      "lowercase12345678", // No special character
    ];

    test.each(validPasswords)("accepts compliant password: %s", (password) => {
      const { error } = authValidation.resetPassword.validate({
        email: "test@example.com",
        otp: "123456",
        newPassword: password,
      });
      expect(error).toBeUndefined();
    });

    test.each(invalidPasswords)("rejects non-compliant password: %s", (password) => {
      const { error } = authValidation.resetPassword.validate({
        email: "test@example.com",
        otp: "123456",
        newPassword: password,
      });
      expect(error).toBeDefined();
    });
  });

  // ============================================================
  // PROBLEM 3: Forgot Password — Unregistered Email Rejection
  // ============================================================
  describe("Problem 3: Forgot Password User Existence Check", () => {
    test("rejects when email is NOT registered in database", async () => {
      UserRepository.findByEmail.mockResolvedValue(null);

      await expect(
        AuthService.forgotPassword({ email: "unknown@example.com" }, "127.0.0.1")
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.NOT_FOUND,
          errorCode: ERROR_CODES.USER_001,
          message: "No account is registered with this email address.",
        })
      );

      // Verify OTP was never generated
      expect(AuthRepository.createOtp).not.toHaveBeenCalled();
    });

    test("generates and sends OTP when email IS registered", async () => {
      const mockUser = {
        _id: "user_123",
        email: "registered@example.com",
        isActive: true,
      };

      UserRepository.findByEmail.mockResolvedValue(mockUser);
      CacheService.checkOtpCooldown.mockResolvedValue(true);
      AuthRepository.deleteOtpsByEmailAndPurpose.mockResolvedValue(true);
      AuthRepository.createOtp.mockResolvedValue({});
      CacheService.setOtpCooldown.mockResolvedValue(true);

      const result = await AuthService.forgotPassword(
        { email: "registered@example.com" },
        "127.0.0.1"
      );

      expect(result.success).toBe(true);
      expect(AuthRepository.createOtp).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: mockUser._id,
          email: mockUser.email,
          purpose: "PASSWORD_RESET",
        })
      );
    });
  });

  // ============================================================
  // PROBLEM 4: OTP Expiration & Validity Checking
  // ============================================================
  describe("Problem 4: OTP Expiration & Granular Rejection Messages", () => {
    test("rejects when no OTP record exists", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue(null);

      await expect(
        AuthService.verifyEmail({ email: "user@example.com", otp: "123456" })
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.NOT_FOUND,
          message: "No verification code was found. Please request a new code.",
        })
      );
    });

    test("rejects when OTP has already been used", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        isUsed: true,
        expiresAt: new Date(Date.now() + 60000),
        isMaxAttemptsExceeded: () => false,
      });

      await expect(
        AuthService.verifyEmail({ email: "user@example.com", otp: "123456" })
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.BAD_REQUEST,
          message: "This verification code has already been used. Please request a new code.",
        })
      );
    });

    test("rejects when OTP has expired with AUTH_010", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        isUsed: false,
        expiresAt: new Date(Date.now() - 5000), // Expired 5 seconds ago
        isMaxAttemptsExceeded: () => false,
      });

      await expect(
        AuthService.verifyEmail({ email: "user@example.com", otp: "123456" })
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.BAD_REQUEST,
          errorCode: ERROR_CODES.AUTH_010,
          message: "The verification code has expired. Please request a new code.",
        })
      );
    });

    test("rejects when OTP code does not match", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp_record_1",
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
        isMaxAttemptsExceeded: () => false,
        isOtpCorrect: jest.fn().mockResolvedValue(false), // Mismatch!
      });

      await expect(
        AuthService.verifyEmail({ email: "user@example.com", otp: "999999" })
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.BAD_REQUEST,
          errorCode: ERROR_CODES.AUTH_009,
          message: "Invalid verification code. Please check your email and try again.",
        })
      );

      expect(AuthRepository.incrementOtpAttempts).toHaveBeenCalledWith("otp_record_1");
    });
  });

  // ============================================================
  // PROBLEM 5: Password Reset — Old Password Reuse Prevention
  // ============================================================
  describe("Problem 5: Reset Password Blocks Old Password Reuse", () => {
    test("rejects when new password matches the existing password", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp_reset_1",
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
        isMaxAttemptsExceeded: () => false,
        isOtpCorrect: jest.fn().mockResolvedValue(true),
      });

      const mockUserWithPassword = {
        _id: "user_abc",
        email: "user@example.com",
        isPasswordCorrect: jest.fn().mockResolvedValue(true), // Same password!
      };

      AuthRepository.markOtpAsUsed.mockResolvedValue(true);
      UserRepository.findByEmail.mockResolvedValue(mockUserWithPassword);
      AuthRepository.findUserWithPasswordByEmail.mockResolvedValue(mockUserWithPassword);

      await expect(
        AuthService.resetPassword({
          email: "user@example.com",
          otp: "123456",
          newPassword: "OldPassword123!",
        })
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.BAD_REQUEST,
          errorCode: ERROR_CODES.AUTH_023,
          message: "Your new password cannot be the same as your previous password. Please choose a new, unique password.",
        })
      );

      // Verify updatePassword was NOT called
      expect(AuthRepository.updatePassword).not.toHaveBeenCalled();
    });

    test("accepts and updates when new password is brand new and unique", async () => {
      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp_reset_2",
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
        isMaxAttemptsExceeded: () => false,
        isOtpCorrect: jest.fn().mockResolvedValue(true),
      });

      const mockUserWithPassword = {
        _id: "user_abc",
        email: "user@example.com",
        isPasswordCorrect: jest.fn().mockResolvedValue(false), // Different password!
      };

      AuthRepository.markOtpAsUsed.mockResolvedValue(true);
      UserRepository.findByEmail.mockResolvedValue(mockUserWithPassword);
      AuthRepository.findUserWithPasswordByEmail.mockResolvedValue(mockUserWithPassword);
      AuthRepository.updatePassword.mockResolvedValue({});
      SessionService.revokeAllSessions.mockResolvedValue(true);

      const result = await AuthService.resetPassword({
        email: "user@example.com",
        otp: "123456",
        newPassword: "BrandNewPass123#",
      });

      expect(result.success).toBe(true);
      expect(AuthRepository.updatePassword).toHaveBeenCalledWith(
        "user_abc",
        expect.any(String)
      );
      expect(SessionService.revokeAllSessions).toHaveBeenCalledWith("user_abc");
    });
  });

  // ============================================================
  // PROBLEM 6: Login Verification (Registered & Valid Password)
  // ============================================================
  describe("Problem 6: Login Verification", () => {
    test("rejects login when user is NOT registered", async () => {
      UserRepository.findForLogin.mockResolvedValue(null);

      await expect(
        AuthService.loginUser(
          { identifier: "nonexistent@example.com", password: "Password123!", deviceId: "device_1" },
          { clientIp: "127.0.0.1" }
        )
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.UNAUTHORIZED,
        })
      );
    });

    test("rejects login when password does not match", async () => {
      const mockUser = {
        _id: "user_1",
        email: "user@example.com",
        isLocked: () => false,
        isActive: true,
        isPasswordCorrect: jest.fn().mockResolvedValue(false), // Wrong password!
      };

      UserRepository.findForLogin.mockResolvedValue(mockUser);
      AuthRepository.incrementFailedLoginAttempts.mockResolvedValue(mockUser);

      await expect(
        AuthService.loginUser(
          { identifier: "user@example.com", password: "WrongPassword1!", deviceId: "device_1" },
          { clientIp: "127.0.0.1" }
        )
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.UNAUTHORIZED,
        })
      );
    });

    test("rejects login when email is not verified", async () => {
      const mockUser = {
        _id: "user_1",
        email: "user@example.com",
        isLocked: () => false,
        isActive: true,
        isPasswordCorrect: jest.fn().mockResolvedValue(true),
        isEmailVerified: false, // Not verified!
      };

      UserRepository.findForLogin.mockResolvedValue(mockUser);

      await expect(
        AuthService.loginUser(
          { identifier: "user@example.com", password: "CorrectPassword1!", deviceId: "device_1" },
          { clientIp: "127.0.0.1" }
        )
      ).rejects.toThrow(
        expect.objectContaining({
          statusCode: STATUS_CODES.FORBIDDEN,
          message: "Please verify your email first.",
        })
      );
    });
  });

  // ============================================================
  // MANDATORY FULL NAME & OPTIONAL USERNAME
  // ============================================================
  describe("Registration: Mandatory Full Name & Optional Username", () => {
    test("rejects registration when Full Name is missing or empty", () => {
      const { error } = authValidation.register.validate({
        email: "user@example.com",
        password: "Password123!",
      });
      expect(error).toBeDefined();
      expect(error.details[0].message).toMatch(/full name is required/i);
    });

    test("accepts registration with Full Name and NO username", () => {
      const { error } = authValidation.register.validate({
        name: "Rajesh Roshan",
        email: "user@example.com",
        password: "Password123!",
      });
      expect(error).toBeUndefined();
    });

    test("accepts registration with Full Name AND valid username if provided", () => {
      const { error } = authValidation.register.validate({
        name: "Rajesh Roshan",
        username: "rajesh_roshan",
        email: "user@example.com",
        password: "Password123!",
      });
      expect(error).toBeUndefined();
    });
  });
});
