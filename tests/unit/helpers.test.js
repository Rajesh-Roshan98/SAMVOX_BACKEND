const Helpers = require("../../src/utils/helpers");
const AuthService = require("../../src/services/authService");
const AuthRepository = require("../../src/repositories/authRepository");
const UserRepository = require("../../src/repositories/userRepository");
const SettingsRepository = require("../../src/repositories/settingsRepository");
const eventBus = require("../../src/events/eventBus");
const requireMaintenanceCheck = require("../../src/middleware/maintenanceMiddleware");
const features = require("../../src/config/features");
const { STATUS_CODES, APP_CONSTANTS } = require("../../src/constants");

describe("Helpers & Integration Test Suite", () => {
  describe("1. Helpers.generateNumericOTP Unit Tests", () => {
    test("should generate exactly 6 numeric digits by default", () => {
      const otp = Helpers.generateNumericOTP();
      expect(typeof otp).toBe("string");
      expect(otp).toHaveLength(6);
      expect(/^\d{6}$/.test(otp)).toBe(true);
    });

    test("should strictly fall within range 100000 to 999999 (non-zero leading digit)", () => {
      for (let i = 0; i < 50; i++) {
        const otp = Helpers.generateNumericOTP();
        const num = Number(otp);
        expect(num).toBeGreaterThanOrEqual(100000);
        expect(num).toBeLessThanOrEqual(999999);
        expect(otp.charAt(0)).not.toBe("0");
      }
    });

    test("should support custom valid lengths (4 and 8 digits)", () => {
      const otp4 = Helpers.generateNumericOTP(4);
      expect(otp4).toHaveLength(4);
      expect(Number(otp4)).toBeGreaterThanOrEqual(1000);
      expect(Number(otp4)).toBeLessThanOrEqual(9999);
      expect(otp4.charAt(0)).not.toBe("0");

      const otp8 = Helpers.generateNumericOTP(8);
      expect(otp8).toHaveLength(8);
      expect(Number(otp8)).toBeGreaterThanOrEqual(10000000);
      expect(Number(otp8)).toBeLessThanOrEqual(99999999);
      expect(otp8.charAt(0)).not.toBe("0");
    });

    test("should safely fall back to 6 digits for invalid lengths (null, negative, non-integer, strings)", () => {
      const invalidInputs = [null, undefined, -5, 0, 1.5, "6", "abc", NaN, true, false, {}];

      invalidInputs.forEach((input) => {
        const otp = Helpers.generateNumericOTP(input);
        expect(otp).toHaveLength(6);
        expect(/^\d{6}$/.test(otp)).toBe(true);
        expect(Number(otp)).toBeGreaterThanOrEqual(100000);
        expect(Number(otp)).toBeLessThanOrEqual(999999);
      });
    });

    test("should not use Math.random in generateNumericOTP", () => {
      const mathRandomSpy = jest.spyOn(Math, "random");
      Helpers.generateNumericOTP();
      expect(mathRandomSpy).not.toHaveBeenCalled();
      mathRandomSpy.mockRestore();
    });
  });

  describe("2. Helpers.capitalize Unit Tests", () => {
    test("should capitalize single lowercase word", () => {
      expect(Helpers.capitalize("uploads")).toBe("Uploads");
    });

    test("should normalize all-caps word to titlecase", () => {
      expect(Helpers.capitalize("AUTH")).toBe("Auth");
    });

    test("should safely handle non-string and falsy inputs without throwing", () => {
      expect(Helpers.capitalize("")).toBe("");
      expect(Helpers.capitalize(null)).toBe("");
      expect(Helpers.capitalize(undefined)).toBe("");
      expect(Helpers.capitalize(123)).toBe("");
      expect(Helpers.capitalize(0)).toBe("");
      expect(Helpers.capitalize(true)).toBe("");
      expect(Helpers.capitalize(false)).toBe("");
      expect(Helpers.capitalize({})).toBe("");
      expect(Helpers.capitalize([])).toBe("");
    });
  });

  describe("3. Maintenance Middleware Capitalization Verification", () => {
    const modules = [
      { key: "auth", expected: "Auth" },
      { key: "users", expected: "Users" },
      { key: "profile", expected: "Profile" },
      { key: "chats", expected: "Chats" },
      { key: "groups", expected: "Groups" },
      { key: "messages", expected: "Messages" },
      { key: "notifications", expected: "Notifications" },
      { key: "sessions", expected: "Sessions" },
      { key: "settings", expected: "Settings" },
      { key: "uploads", expected: "Uploads" }
    ];

    test.each(modules)("should format maintenance response for module '$key' as '$expected'", ({ key, expected }) => {
      const originalFlag = features.modules[key];
      features.modules[key] = true;

      const req = { originalUrl: `/api/v1/${key}`, method: "GET" };
      let jsonPayload = null;
      let statusCode = null;

      const res = {
        setHeader: jest.fn(),
        status: jest.fn((code) => {
          statusCode = code;
          return {
            json: (payload) => {
              jsonPayload = payload;
              return payload;
            }
          };
        })
      };
      const next = jest.fn();

      const middleware = requireMaintenanceCheck(key);
      middleware(req, res, next);

      expect(statusCode).toBe(STATUS_CODES.SERVICE_UNAVAILABLE);
      expect(jsonPayload.message).toBe(`${expected} services are currently undergoing maintenance.`);
      expect(next).not.toHaveBeenCalled();

      features.modules[key] = originalFlag;
    });
  });

  describe("4. Authentication Flow Integration with Helpers.generateNumericOTP", () => {
    const CacheService = require("../../src/services/cacheService");

    beforeEach(() => {
      jest.spyOn(CacheService, "checkOtpCooldown").mockResolvedValue(true);
      jest.spyOn(CacheService, "setOtpCooldown").mockResolvedValue(true);
      jest.spyOn(AuthRepository, "deleteOtpsByEmailAndPurpose").mockResolvedValue(true);
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    test("registerUser should generate a valid 6-digit OTP string and emit event", async () => {
      jest.spyOn(UserRepository, "findByEmail").mockResolvedValue(null);
      jest.spyOn(UserRepository, "findByUsername").mockResolvedValue(null);
      jest.spyOn(UserRepository, "createUser").mockResolvedValue({ _id: "user123", email: "test@example.com", name: "Test" });
      jest.spyOn(SettingsRepository, "createDefaultSettings").mockResolvedValue({});

      let capturedOtpRecord = null;
      jest.spyOn(AuthRepository, "createOtp").mockImplementation((data) => {
        capturedOtpRecord = data;
        return Promise.resolve(data);
      });

      let capturedEventPayload = null;
      jest.spyOn(eventBus, "emit").mockImplementation((event, payload) => {
        if (event && event.includes("otp_generated")) {
          capturedEventPayload = payload;
        }
      });

      const bodyData = {
        username: "testuser",
        email: "test@example.com",
        password: "Password123!",
        confirmPassword: "Password123!"
      };

      await AuthService.registerUser(bodyData, "127.0.0.1");

      expect(capturedOtpRecord).toBeDefined();
      expect(typeof capturedOtpRecord.otp).toBe("string");
      expect(capturedOtpRecord.otp).toHaveLength(6);
      expect(Number(capturedOtpRecord.otp)).toBeGreaterThanOrEqual(100000);
      expect(Number(capturedOtpRecord.otp)).toBeLessThanOrEqual(999999);

      expect(capturedEventPayload).toBeDefined();
      expect(capturedEventPayload.otp).toBe(capturedOtpRecord.otp);
      expect(capturedEventPayload.email).toBe("test@example.com");
    });

    test("resendVerificationOtp should generate a new valid 6-digit OTP string and emit event", async () => {
      jest.spyOn(UserRepository, "findByEmail").mockResolvedValue({
        _id: "user123",
        email: "resend@example.com",
        isEmailVerified: false
      });

      let capturedOtpRecord = null;
      jest.spyOn(AuthRepository, "createOtp").mockImplementation((data) => {
        capturedOtpRecord = data;
        return Promise.resolve(data);
      });

      let capturedEventPayload = null;
      jest.spyOn(eventBus, "emit").mockImplementation((event, payload) => {
        if (event && event.includes("otp_generated")) {
          capturedEventPayload = payload;
        }
      });

      await AuthService.resendVerificationOtp({ email: "resend@example.com" }, "127.0.0.1");

      expect(capturedOtpRecord).toBeDefined();
      expect(typeof capturedOtpRecord.otp).toBe("string");
      expect(capturedOtpRecord.otp).toHaveLength(6);
      expect(Number(capturedOtpRecord.otp)).toBeGreaterThanOrEqual(100000);
      expect(Number(capturedOtpRecord.otp)).toBeLessThanOrEqual(999999);
      expect(capturedEventPayload.otp).toBe(capturedOtpRecord.otp);
    });

    test("forgotPassword and resetPassword flow should work with generated string OTP", async () => {
      const SessionService = require("../../src/services/sessionService");

      const mockUser = {
        _id: "user123",
        email: "forgot@example.com",
        isActive: true,
        save: jest.fn().mockResolvedValue(true)
      };

      jest.spyOn(UserRepository, "findByEmail").mockResolvedValue(mockUser);
      jest.spyOn(UserRepository, "findById").mockResolvedValue(mockUser);

      let savedOtp = null;
      jest.spyOn(AuthRepository, "createOtp").mockImplementation((data) => {
        savedOtp = data.otp;
        return Promise.resolve(data);
      });

      let capturedEventPayload = null;
      jest.spyOn(eventBus, "emit").mockImplementation((event, payload) => {
        if (event && event.includes("otp_generated")) {
          capturedEventPayload = payload;
        }
      });

      await AuthService.forgotPassword({ email: "forgot@example.com" }, "127.0.0.1");

      expect(savedOtp).toBeDefined();
      expect(typeof savedOtp).toBe("string");
      expect(savedOtp).toHaveLength(6);
      expect(Number(savedOtp)).toBeGreaterThanOrEqual(100000);
      expect(capturedEventPayload.otp).toBe(savedOtp);

      const mockOtpRecord = {
        _id: "otp123",
        isValid: () => true,
        isOtpCorrect: jest.fn().mockImplementation((entered) => Promise.resolve(entered === savedOtp))
      };
      jest.spyOn(AuthRepository, "findLatestOtp").mockResolvedValue(mockOtpRecord);
      jest.spyOn(AuthRepository, "markOtpAsUsed").mockResolvedValue(true);
      jest.spyOn(AuthRepository, "updatePassword").mockResolvedValue(true);
      jest.spyOn(SessionService, "revokeAllSessions").mockResolvedValue(true);
      jest.spyOn(mockUser, "save").mockResolvedValue(true);

      const resetResult = await AuthService.resetPassword({
        email: "forgot@example.com",
        otp: savedOtp,
        newPassword: "NewPassword123!",
        confirmPassword: "NewPassword123!"
      });

      expect(mockOtpRecord.isOtpCorrect).toHaveBeenCalledWith(savedOtp);
      expect(resetResult.message).toBe("Password reset successfully. Please log in with your new password.");
    });
  });
});
