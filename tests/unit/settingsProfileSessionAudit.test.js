const mongoose = require("mongoose");
const SettingsService = require("../../src/services/settingsService");
const SettingsRepository = require("../../src/repositories/settingsRepository");
const settingsValidation = require("../../src/validations/settingsValidation");
const ProfileService = require("../../src/services/profileService");
const ProfileRepository = require("../../src/repositories/profileRepository");
const SessionService = require("../../src/services/sessionService");
const SessionRepository = require("../../src/repositories/sessionRepository");
const UserRepository = require("../../src/repositories/userRepository");
const ChatService = require("../../src/services/chatService");
const ChatRepository = require("../../src/repositories/chatRepository");
const NotificationService = require("../../src/services/notificationService");
const CacheService = require("../../src/services/cacheService");
const eventBus = require("../../src/events/eventBus");
const { APP_CONSTANTS, NOTIFICATION_CATEGORIES, NOTIFICATION_PRIORITIES } = require("../../src/constants");

jest.mock("../../src/repositories/settingsRepository");
jest.mock("../../src/models/Settings", () => ({
  findOne: jest.fn().mockReturnValue({
    lean: jest.fn().mockResolvedValue({
      notifications: {
        messageNotifications: false,
        pushNotifications: true,
      },
    }),
  }),
}));
jest.mock("../../src/repositories/profileRepository");
jest.mock("../../src/repositories/sessionRepository");
jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/chatRepository");
jest.mock("../../src/services/cacheService", () => ({
  getUserSettingsCache: jest.fn().mockResolvedValue(null),
  setUserSettingsCache: jest.fn().mockResolvedValue(true),
  invalidateUserSettingsCache: jest.fn().mockResolvedValue(true),
  getUserPrivacySettingsCache: jest.fn().mockResolvedValue(null),
  setUserPrivacySettingsCache: jest.fn().mockResolvedValue(true),
  checkDataExportCooldown: jest.fn().mockResolvedValue(true),
  setDataExportCooldown: jest.fn().mockResolvedValue(true),
  checkSettingsUpdateLimit: jest.fn().mockResolvedValue(true),
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(true),
  refreshProfileCache: jest.fn().mockResolvedValue(true),
  getChatListCache: jest.fn().mockResolvedValue(null),
  setChatListCache: jest.fn().mockResolvedValue(true),
  invalidateChatListCache: jest.fn().mockResolvedValue(true),
  checkNotificationDebounce: jest.fn().mockResolvedValue(false),
  setNotificationDebounce: jest.fn().mockResolvedValue(true),
  blacklistToken: jest.fn().mockResolvedValue(true),
  consumeStepUpVerificationToken: jest.fn().mockResolvedValue(true),
}));
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: { add: jest.fn().mockResolvedValue(true) },
}));
jest.mock("../../src/events/eventBus", () => ({
  emit: jest.fn(),
  on: jest.fn(),
}));

describe("Settings, Profile, Session, Chat & Notification Audit Suite", () => {
  const userId = new mongoose.Types.ObjectId().toString();
  const otherUserId = new mongoose.Types.ObjectId().toString();
  const sessionId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Settings Validation & Service", () => {
    it("accepts all 4 supported languages (en, hi, fr, de) and rejects unsupported codes", () => {
      for (const lang of ["en", "hi", "fr", "de"]) {
        const { error } = settingsValidation.updateAppearanceSchema.validate({ language: lang });
        expect(error).toBeUndefined();
      }
      const { error: badError } = settingsValidation.updateAppearanceSchema.validate({ language: "es" });
      expect(badError).toBeDefined();
    });

    it("rejects empty update payloads across settings schemas", () => {
      expect(settingsValidation.updatePrivacySchema.validate({}).error).toBeDefined();
      expect(settingsValidation.updateAppearanceSchema.validate({}).error).toBeDefined();
      expect(settingsValidation.updateSecuritySchema.validate({}).error).toBeDefined();
      expect(settingsValidation.updateDataStorageSchema.validate({}).error).toBeDefined();
    });

    it("creates default settings when none exist on getUserSettings", async () => {
      SettingsRepository.findByUserId.mockResolvedValueOnce(null);
      SettingsRepository.createDefaultSettings.mockResolvedValueOnce({
        userId,
        privacy: APP_CONSTANTS.DEFAULTS.SETTINGS.PRIVACY,
        notifications: APP_CONSTANTS.DEFAULTS.SETTINGS.NOTIFICATIONS,
        chat: APP_CONSTANTS.DEFAULTS.SETTINGS.CHAT,
        appearance: APP_CONSTANTS.DEFAULTS.SETTINGS.APPEARANCE,
        security: APP_CONSTANTS.DEFAULTS.SETTINGS.SECURITY,
        dataAndStorage: APP_CONSTANTS.DEFAULTS.SETTINGS.DATA_AND_STORAGE,
      });

      const result = await SettingsService.getUserSettings(userId);
      expect(SettingsRepository.createDefaultSettings).toHaveBeenCalledWith(userId);
      expect(result.appearance.language).toBe("en");
      expect(result.appearance.theme).toBe("system");
    });

    it("persists appearance language change, invalidates cache, and emits update event", async () => {
      SettingsRepository.updateAppearance.mockResolvedValueOnce({
        userId,
        appearance: { theme: "dark", language: "hi", timeFormat: "24h" },
      });

      const result = await SettingsService.updateAppearanceSettings(userId, { language: "hi" });
      expect(SettingsRepository.updateAppearance).toHaveBeenCalledWith(userId, { language: "hi" });
      expect(CacheService.invalidateUserSettingsCache).toHaveBeenCalledWith(userId);
      expect(eventBus.emit).toHaveBeenCalled();
      expect(result.language).toBe("hi");
    });

    it("rejects requestDataExport with 403 when step-up verification token is invalid or missing", async () => {
      CacheService.consumeStepUpVerificationToken.mockResolvedValueOnce(false);
      await expect(
        SettingsService.requestDataExport(userId, { format: "json", verificationToken: "bad-token" })
      ).rejects.toThrow(/verify your password or OTP/i);
      expect(CacheService.setDataExportCooldown).not.toHaveBeenCalled();
    });

    it("enforces 24h cooldown and emits DATA_EXPORT_REQUESTED when step-up token is valid", async () => {
      CacheService.consumeStepUpVerificationToken.mockResolvedValueOnce(true);
      CacheService.checkDataExportCooldown.mockResolvedValueOnce(false);
      await expect(
        SettingsService.requestDataExport(userId, { format: "json", verificationToken: "valid-token" })
      ).rejects.toThrow();

      CacheService.consumeStepUpVerificationToken.mockResolvedValueOnce(true);
      CacheService.checkDataExportCooldown.mockResolvedValueOnce(true);
      const res = await SettingsService.requestDataExport(userId, {
        format: "html",
        verificationToken: "valid-token",
      });
      expect(CacheService.setDataExportCooldown).toHaveBeenCalledWith(userId);
      expect(eventBus.emit).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ userId, format: "html" })
      );
      expect(res.status).toBe("processing");
      expect(res.format).toBe("html");
    });
  });

  describe("2. Profile Service", () => {
    it("updates allowed profile fields and rejects duplicate username", async () => {
      ProfileRepository.getProfileById.mockResolvedValueOnce({ _id: userId, username: "oldname" });
      ProfileRepository.checkUsernameExists.mockResolvedValueOnce({ _id: otherUserId, username: "taken" });
      await expect(
        ProfileService.updateProfile(userId, { username: "taken" })
      ).rejects.toThrow();

      ProfileRepository.getProfileById.mockResolvedValueOnce({ _id: userId, username: "oldname" });
      ProfileRepository.checkUsernameExists.mockResolvedValueOnce(null);
      ProfileRepository.updateProfileWithOldData.mockResolvedValueOnce({
        oldUser: { _id: userId, username: "oldname" },
        updatedUser: {
          _id: userId,
          name: "Sam Vox",
          username: "newname",
          bio: "Hello",
        },
      });

      const updated = await ProfileService.updateProfile(userId, {
        name: "Sam Vox",
        username: "newname",
        bio: "Hello",
      });
      expect(updated.username).toBe("newname");
      expect(CacheService.refreshProfileCache).toHaveBeenCalled();
    });
  });

  describe("3. Session Management & Cross-User Isolation", () => {
    it("revokes only a session belonging to the requesting user", async () => {
      SessionRepository.findSessionById.mockResolvedValueOnce({
        _id: sessionId,
        userId: otherUserId,
        deviceId: "dev-other",
        isRevoked: false,
      });

      await expect(
        SessionService.revokeSession(userId, sessionId)
      ).rejects.toThrow();
    });

    it("revokes a valid owned session and emits revocation event", async () => {
      SessionRepository.findSessionById.mockResolvedValueOnce({
        _id: sessionId,
        userId,
        deviceId: "dev-2",
        isRevoked: false,
      });
      SessionRepository.deleteSession.mockResolvedValueOnce({
        _id: sessionId,
        userId,
        deviceId: "dev-2",
        isRevoked: true,
      });

      const res = await SessionService.revokeSession(userId, sessionId);
      expect(SessionRepository.deleteSession).toHaveBeenCalledWith(sessionId);
      expect(eventBus.emit).toHaveBeenCalled();
      expect(res.success).toBe(true);
    });
  });

  describe("4. Chat Direct Message Requests Privacy Enforcement", () => {
    it("blocks creating direct chat when target user sets messageRequests to nobody", async () => {
      UserRepository.findById.mockResolvedValueOnce({ _id: otherUserId, isActive: true });
      ChatRepository.findDirectChat.mockResolvedValueOnce(null);
      SettingsRepository.findByUserId.mockResolvedValueOnce({
        privacy: { messageRequests: "nobody" },
      });

      await expect(
        ChatService.createDirectChat(userId, otherUserId)
      ).rejects.toThrow();
    });
  });

  describe("5. Notification Preference Enforcement", () => {
    it("respects disabled messageNotifications while always allowing security notifications", async () => {
      SettingsRepository.findByUserId.mockResolvedValueOnce({
        notifications: {
          messageNotifications: false,
          pushNotifications: true,
        },
      });

      const msgAllowed = await NotificationService.shouldDeliverNotification(
        userId,
        NOTIFICATION_CATEGORIES.CHAT,
        NOTIFICATION_PRIORITIES.NORMAL
      );
      expect(msgAllowed).toBe(false);

      const secAllowed = await NotificationService.shouldDeliverNotification(
        userId,
        NOTIFICATION_CATEGORIES.SECURITY,
        NOTIFICATION_PRIORITIES.CRITICAL
      );
      expect(secAllowed).toBe(true);
    });
  });
});
