/**
 * OAuth (Google/GitHub), Two-Factor Authentication (2FA), & Security Alert Email Audit Suite
 * Verifies intended enterprise behavior and catches security/contract gaps.
 */

const mongoose = require("mongoose");
const AuthService = require("../../src/services/authService");
const UserRepository = require("../../src/repositories/userRepository");
const AuthRepository = require("../../src/repositories/authRepository");
const SessionRepository = require("../../src/repositories/sessionRepository");
const SettingsRepository = require("../../src/repositories/settingsRepository");
const CacheService = require("../../src/services/cacheService");
const EmailService = require("../../src/services/emailService");
const registerAuthEvents = require("../../src/events/authEvents");
const eventBus = require("../../src/events/eventBus");
const envConfig = require("../../src/config/envConfig");
const SettingsDTO = require("../../src/dto/settings.dto");
const { emailQueue } = require("../../src/queues/emailQueue");
const { EVENT_CONSTANTS, JOBS } = require("../../src/constants");

jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/authRepository");
jest.mock("../../src/repositories/sessionRepository");
jest.mock("../../src/repositories/settingsRepository");
jest.mock("../../src/services/cacheService", () => ({
  checkOtpCooldown: jest.fn().mockResolvedValue(true),
  setOtpCooldown: jest.fn().mockResolvedValue(true),
  setMfaChallenge: jest.fn().mockResolvedValue(true),
  getMfaChallenge: jest.fn().mockResolvedValue(null),
  deleteMfaChallenge: jest.fn().mockResolvedValue(true),
  invalidateUserSettingsCache: jest.fn().mockResolvedValue(true),
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(true),
  del: jest.fn().mockResolvedValue(true),
  blacklistToken: jest.fn().mockResolvedValue(true),
}));
jest.mock("../../src/queues/emailQueue", () => ({
  emailQueue: { add: jest.fn().mockResolvedValue(true) },
}));
jest.mock("../../src/email/mailer", () => ({
  sendEmail: jest.fn().mockResolvedValue({ messageId: "msg-1" }),
}));

describe("OAuth, 2FA & Security Email Verification Suite", () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const mockSession = {
    _id: new mongoose.Types.ObjectId(),
    userId,
    deviceId: "dev-oauth-1",
    tokenFamily: "fam-1",
  };

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  describe("1. OAuth Login & Register (Google & GitHub)", () => {
    it("creates or logs in a Google OAuth user with valid idToken and matching audience", async () => {
      const expectedAud = envConfig.oauth?.googleClientId || "expected-google-client-id";
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: "google-sub-123",
          aud: expectedAud,
          email: "oauth@example.com",
          email_verified: "true",
          name: "OAuth User",
          picture: "https://lh3.googleusercontent.com/a.jpg",
        }),
      });

      UserRepository.findByEmail.mockResolvedValue(null);
      UserRepository.createUser.mockResolvedValue({
        _id: userId,
        email: "oauth@example.com",
        name: "OAuth User",
        authProvider: "google",
        isEmailVerified: true,
        twoFactorEnabled: false,
      });
      SettingsRepository.createDefaultSettings.mockResolvedValue({});
      SettingsRepository.findByUserId.mockResolvedValue({ security: { twoFactorEnabled: false } });
      SessionRepository.findCurrentSession.mockResolvedValue(null);
      SessionRepository.countActiveSessions.mockResolvedValue(0);
      SessionRepository.createSession.mockResolvedValue(mockSession);
      AuthRepository.recordSuccessfulLogin.mockResolvedValue(true);

      const res = await AuthService.loginWithGoogle(
        { idToken: "valid-id-token", deviceId: "dev-oauth-1" },
        { ipAddress: "127.0.0.1", userAgent: "Chrome" }
      );

      expect(res.tokens?.accessToken).toBeTruthy();
      expect(res.user.email).toBe("oauth@example.com");
    });

    it("rejects Google idToken issued for a different OAuth client audience (aud mismatch)", async () => {
      process.env.GOOGLE_CLIENT_ID = "my-samvox-client-id";
      global.fetch.mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          sub: "google-sub-999",
          aud: "attacker-other-app-client-id",
          email: "victim@example.com",
          email_verified: "true",
          name: "Victim",
        }),
      });

      await expect(
        AuthService.loginWithGoogle(
          { idToken: "foreign-app-id-token", deviceId: "dev-oauth-1" },
          { ipAddress: "127.0.0.1", userAgent: "Chrome" }
        )
      ).rejects.toThrow();
    });

    it("exchanges GitHub OAuth code and authenticates user", async () => {
      global.fetch
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ access_token: "gh-access-tok" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            id: 778899,
            login: "ghuser",
            name: "GitHub User",
            avatar_url: "https://avatars.githubusercontent.com/u/1",
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: async () => [{ email: "gh@example.com", primary: true, verified: true }],
        });

      UserRepository.findByEmail.mockResolvedValue({
        _id: userId,
        email: "gh@example.com",
        name: "GitHub User",
        authProvider: "github",
        isEmailVerified: true,
        twoFactorEnabled: false,
        save: jest.fn().mockResolvedValue(true),
      });
      SettingsRepository.findByUserId.mockResolvedValue({ security: { twoFactorEnabled: false } });
      SessionRepository.findCurrentSession.mockResolvedValue(null);
      SessionRepository.countActiveSessions.mockResolvedValue(0);
      SessionRepository.createSession.mockResolvedValue(mockSession);
      AuthRepository.recordSuccessfulLogin.mockResolvedValue(true);

      const res = await AuthService.loginWithGithub(
        { code: "gh-auth-code", deviceId: "dev-oauth-1" },
        { ipAddress: "127.0.0.1", userAgent: "Chrome" }
      );

      expect(res.tokens?.accessToken).toBeTruthy();
      expect(res.user.email).toBe("gh@example.com");
    });
  });

  describe("2. Two-Factor Authentication (2FA)", () => {
    it("returns requiresTwoFactor challenge on login when twoFactorEnabled is true", async () => {
      UserRepository.findForLogin.mockResolvedValue({
        _id: userId,
        email: "2fa@example.com",
        name: "2FA User",
        isEmailVerified: true,
        isActive: true,
        twoFactorEnabled: true,
        isLocked: () => false,
        isPasswordCorrect: jest.fn().mockResolvedValue(true),
      });
      SettingsRepository.findByUserId.mockResolvedValue({ security: { twoFactorEnabled: true } });
      AuthRepository.deleteOtpsByEmailAndPurpose.mockResolvedValue(true);
      AuthRepository.createOtp.mockResolvedValue({});

      const res = await AuthService.loginUser(
        { identifier: "2fa@example.com", password: "Valid@123", deviceId: "dev-1" },
        { ipAddress: "127.0.0.1", userAgent: "Chrome" }
      );

      expect(res.requiresTwoFactor).toBe(true);
      expect(res.mfaToken).toBeTruthy();
      expect(res.tokens).toBeUndefined();
      expect(SessionRepository.createSession).not.toHaveBeenCalled();
    });

    it("blocks verifyTwoFactor when OTP max attempts are exceeded (brute-force guard)", async () => {
      CacheService.getMfaChallenge.mockResolvedValueOnce({ userId, email: "2fa@example.com" });
      UserRepository.findById.mockResolvedValue({
        _id: userId,
        email: "2fa@example.com",
        twoFactorEnabled: true,
        isActive: true,
      });
      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp-1",
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
        attempts: 5,
        isMaxAttemptsExceeded: jest.fn().mockReturnValue(true),
        isOtpCorrect: jest.fn().mockResolvedValue(true),
      });

      await expect(
        AuthService.verifyTwoFactor(
          { mfaToken: "valid-mfa-tok", otp: "123456", deviceId: "dev-1" },
          { ipAddress: "127.0.0.1", userAgent: "Chrome" }
        )
      ).rejects.toThrow();
    });

    it("enables 2FA via enableTwoFactor -> confirmEnableTwoFactor and updates User & Settings", async () => {
      const userDoc = {
        _id: userId,
        email: "2fa@example.com",
        name: "2FA User",
        twoFactorEnabled: false,
        save: jest.fn().mockResolvedValue(true),
      };
      UserRepository.findById.mockResolvedValue(userDoc);
      AuthRepository.findUserWithPasswordById.mockResolvedValue(userDoc);
      AuthRepository.deleteOtpsByEmailAndPurpose.mockResolvedValue(true);
      AuthRepository.createOtp.mockResolvedValue({});

      const initRes = await AuthService.enableTwoFactor(userId, "127.0.0.1");
      expect(initRes).toBeDefined();

      AuthRepository.findLatestOtp.mockResolvedValue({
        _id: "otp-2",
        isUsed: false,
        expiresAt: new Date(Date.now() + 60000),
        attempts: 0,
        isMaxAttemptsExceeded: jest.fn().mockReturnValue(false),
        isOtpCorrect: jest.fn().mockResolvedValue(true),
      });
      AuthRepository.markOtpAsUsed.mockResolvedValue(true);
      SettingsRepository.updateSecurity.mockResolvedValue({
        security: { twoFactorEnabled: true },
      });

      const confirmRes = await AuthService.confirmEnableTwoFactor(userId, { otp: "654321" });
      expect(confirmRes.twoFactorEnabled).toBe(true);
    });

    it("prevents toggling twoFactorEnabled directly via SettingsDTO.securitySettingsDto", () => {
      const dto = SettingsDTO.securitySettingsDto({
        twoFactorEnabled: true,
        loginAlerts: false,
      });
      expect(dto.twoFactorEnabled).toBeUndefined();
      expect(dto.loginAlerts).toBe(false);
    });
  });

  describe("3. Security Email Alerts", () => {
    it("queues SECURITY_ALERT_EMAIL on new device login when loginAlerts/deviceNotifications are enabled", async () => {
      registerAuthEvents(eventBus);
      SettingsRepository.findByUserId.mockResolvedValue({
        security: { loginAlerts: true, deviceNotifications: true },
      });

      eventBus.emit(EVENT_CONSTANTS.AUTH.LOGGED_IN, {
        userId,
        email: "sec@example.com",
        name: "Sec User",
        deviceId: "dev-new",
        deviceName: "Firefox on Windows",
        ipAddress: "1.2.3.4",
        isNewDevice: true,
        timestamp: new Date().toISOString(),
      });

      await new Promise((r) => setTimeout(r, 30));

      expect(emailQueue.add).toHaveBeenCalledWith(
        JOBS.SECURITY_ALERT_EMAIL,
        expect.objectContaining({
          email: "sec@example.com",
          action: "NEW_DEVICE_LOGIN",
        })
      );
    });

    it("passes user name and custom message into securityAlertTemplate when sending security email", async () => {
      const mailer = require("../../src/email/mailer");
      await EmailService.sendSecurityAlertEmail({
        email: "sec@example.com",
        name: "Sam Vox",
        action: "PASSWORD_CHANGED",
        message: "Custom security alert body",
        deviceName: "Chrome",
        ipAddress: "1.2.3.4",
      });

      expect(mailer.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "sec@example.com",
          html: expect.stringContaining("Sam Vox"),
        })
      );
      expect(mailer.sendEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          html: expect.stringContaining("Custom security alert body"),
        })
      );
    });
  });
});
