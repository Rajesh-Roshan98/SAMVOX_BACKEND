/**
 * @file settingsService.js
 * @description Business logic layer for the Settings Module.
 * Connects settingsRepository, cacheService, EventBus, ApiError handling, DTO sanitization, and Mappers.
 */

const SettingsRepository = require("../repositories/settingsRepository");
const cacheService = require("./cacheService");
const eventBus = require("../events/eventBus");
const ApiError = require("../utils/ApiError");
const logger = require("../config/loggerConfig");

// 🔥 NEW: Imported DTO and Mapper for Skinny Controller architecture
const SettingsDTO = require("../dto/settings.dto");
const SettingsMapper = require("../mappers/settingsMapper");

// 🔥 FIX: Added APP_CONSTANTS here so deleteAccount doesn't crash!
const { EVENT_CONSTANTS, STATUS_CODES, API_MESSAGES, ERROR_CODES, APP_CONSTANTS } = require("../constants");

const SettingsService = {
  /**
   * Retrieves complete settings for a user (Cache-Aside pattern).
   * Automatically creates default settings if none exist.
   * @param {string} userId - User ID
   * @returns {Promise<Object>} Settings document
   */
  getUserSettings: async (userId) => {
    if (!userId) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "User ID is required.",
        [],
        ERROR_CODES.SETTINGS_002
      );
    }

    // 1. Check Redis Cache
    const cachedSettings = await cacheService.getUserSettingsCache(userId);
    if (cachedSettings) {
      // 🔥 Apply Mapper before returning
      return SettingsMapper.toSettingsResponse(cachedSettings);
    }

    // 2. Fetch from Database
    let settings = await SettingsRepository.findByUserId(userId);

    // 3. Auto-create defaults if record is missing
    if (!settings) {
      logger.info(`⚙️ Creating default settings record for user: ${userId}`);
      settings = await SettingsRepository.createDefaultSettings(userId);
    }

    if (!settings) {
      throw new ApiError(
        STATUS_CODES.NOT_FOUND,
        API_MESSAGES.NOT_FOUND || "Settings not found",
        [],
        ERROR_CODES.SETTINGS_001
      );
    }

    // 4. Cache and return through the Mapper
    await cacheService.setUserSettingsCache(userId, settings);
    return SettingsMapper.toSettingsResponse(settings);
  },

  /**
   * Updates Privacy Settings section.
   */
  updatePrivacySettings: async (userId, privacyData) => {
    // 🔥 DTO WIRED IN: Sanitize payload before DB operation
    const sanitizedData = SettingsDTO.privacySettingsDto(privacyData);

    return SettingsService._updateSectionHandler({
      userId,
      sectionName: "privacy",
      updatePayload: sanitizedData,
      repoMethod: SettingsRepository.updatePrivacy,
      eventConstant: EVENT_CONSTANTS.SETTINGS.PRIVACY_UPDATED,
      mapperMethod: SettingsMapper.toPrivacyResponse, // 🔥 MAPPER WIRED IN
    });
  },

  /**
   * Updates Notification Settings section.
   */
  updateNotificationSettings: async (userId, notificationData) => {
    // 🔥 DTO WIRED IN
    const sanitizedData = SettingsDTO.notificationSettingsDto(notificationData);

    return SettingsService._updateSectionHandler({
      userId,
      sectionName: "notifications",
      updatePayload: sanitizedData,
      repoMethod: SettingsRepository.updateNotifications,
      eventConstant: EVENT_CONSTANTS.SETTINGS.NOTIFICATION_UPDATED,
      mapperMethod: SettingsMapper.toNotificationResponse,
    });
  },

  /**
   * Updates Chat Settings section.
   */
  updateChatSettings: async (userId, chatData) => {
    // 🔥 DTO WIRED IN
    const sanitizedData = SettingsDTO.chatSettingsDto(chatData);

    return SettingsService._updateSectionHandler({
      userId,
      sectionName: "chat",
      updatePayload: sanitizedData,
      repoMethod: SettingsRepository.updateChat,
      mapperMethod: SettingsMapper.toChatResponse,
    });
  },

  /**
   * Updates Appearance Settings section.
   */
  updateAppearanceSettings: async (userId, appearanceData) => {
    // 🔥 DTO WIRED IN
    const sanitizedData = SettingsDTO.appearanceSettingsDto(appearanceData);

    return SettingsService._updateSectionHandler({
      userId,
      sectionName: "appearance",
      updatePayload: sanitizedData,
      repoMethod: SettingsRepository.updateAppearance,
      eventConstant: EVENT_CONSTANTS.SETTINGS.APPEARANCE_UPDATED,
      mapperMethod: SettingsMapper.toAppearanceResponse,
    });
  },

  /**
   * Updates Security Settings section.
   */
  updateSecuritySettings: async (userId, securityData) => {
    // 🔥 DTO WIRED IN
    const sanitizedData = SettingsDTO.securitySettingsDto(securityData);

    return SettingsService._updateSectionHandler({
      userId,
      sectionName: "security",
      updatePayload: sanitizedData,
      repoMethod: SettingsRepository.updateSecurity,
      eventConstant: EVENT_CONSTANTS.SETTINGS.SECURITY_UPDATED,
      mapperMethod: SettingsMapper.toSecurityResponse,
    });
  },

  /**
   * Restores user settings back to default baseline values.
   */
  resetSettings: async (userId) => {
    if (!userId) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "User ID is required.",
        [],
        ERROR_CODES.SETTINGS_002
      );
    }

    // 1. Reset in Repository
    const resetDoc = await SettingsRepository.resetToDefaults(userId);

    if (!resetDoc) {
      throw new ApiError(
        STATUS_CODES.NOT_FOUND,
        "Failed to reset settings.",
        [],
        ERROR_CODES.SETTINGS_004 || "SETTINGS_004"
      );
    }

    // 2. Invalidate Redis Cache
    await cacheService.invalidateUserSettingsCache(userId);

    // 3. Emit Reset Event
    eventBus.emit(EVENT_CONSTANTS.SETTINGS.RESET, {
      userId,
      timestamp: new Date().toISOString(),
    });

    logger.info(`🔄 Settings reset to defaults for user: ${userId}`);
    
    // 🔥 MAPPER WIRED IN
    return SettingsMapper.toSettingsResponse(resetDoc);
  },

  /**
   * FUTURE NEED: Updates Data & Storage preferences.
   */
  updateDataAndStorageSettings: async (userId, dataStorageData) => {
    const sanitizedData = SettingsDTO.dataStorageSettingsDto(dataStorageData);

    return SettingsService._updateSectionHandler({
      userId,
      sectionName: "dataAndStorage",
      updatePayload: sanitizedData,
      repoMethod: SettingsRepository.updateDataAndStorage,
      mapperMethod: SettingsMapper.toDataStorageResponse,
    });
  },

  /**
   * FUTURE NEED: Fast privacy projection fetch for profile/chat visibility checks.
   */
  getUserPrivacySettings: async (userId) => {
    if (!userId) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "User ID is required.",
        [],
        ERROR_CODES.SETTINGS_002
      );
    }

    // Check high-speed privacy cache first
    const cachedPrivacy = await cacheService.getUserPrivacySettingsCache(userId);
    if (cachedPrivacy) {
      return SettingsMapper.toPrivacyResponse(cachedPrivacy);
    }

    const privacyData = await SettingsRepository.getPrivacySettingsOnly(userId);
    if (privacyData) {
      await cacheService.setUserPrivacySettingsCache(userId, privacyData);
    }

    return SettingsMapper.toPrivacyResponse(privacyData || {});
  },

  /**
   * Requests GDPR Data Export with 24-hour rate limit cooldown.
   */
  requestDataExport: async (userId, bodyData = {}) => {
    if (!userId) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "User ID is required.",
        [],
        ERROR_CODES.SETTINGS_002
      );
    }

    // 🔥 DTO WIRED IN
    const sanitizedData = SettingsDTO.requestDataExportDto(bodyData);
    const format = sanitizedData.format || "json";

    // 1. Check 24-Hour Cooldown in Redis
    const isEligible = await cacheService.checkDataExportCooldown(userId);
    if (!isEligible) {
      throw new ApiError(
        STATUS_CODES.TOO_MANY_REQUESTS,
        "Data export requested too recently. You can request an export once every 24 hours.",
        [],
        ERROR_CODES.SETTINGS_005 || "SETTINGS_005"
      );
    }

    // 2. Set Cooldown Lock
    await cacheService.setDataExportCooldown(userId);

    // 3. Queue Background Processing Job via Event
    eventBus.emit(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_REQUESTED, {
      userId,
      format,
      timestamp: new Date().toISOString(),
    });

    logger.info(`📦 Data export requested for user: ${userId}`);
    
    // 🔥 MAPPER WIRED IN
    return SettingsMapper.toDataExportResponse({
      status: "processing",
      format,
      requestedAt: new Date().toISOString(),
    });
  },

  /**
   * Revokes a target device session remotely.
   */
  revokeSession: async (userId, bodyData = {}) => {
    // 🔥 DTO WIRED IN
    const sanitizedData = SettingsDTO.revokeDeviceDto(bodyData);
    const deviceId = sanitizedData.deviceId;

    if (!userId || !deviceId) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "User ID and Device ID are required.",
        [],
        ERROR_CODES.SETTINGS_002
      );
    }

    // Trigger Session Termination Event (Fires Force Logout Socket)
    eventBus.emit(EVENT_CONSTANTS.USER.SESSION_TERMINATED, {
      userId,
      deviceId,
      timestamp: new Date().toISOString(),
    });

    logger.info(`🚫 Remote session ${deviceId} revoked for user: ${userId}`);
    
    // 🔥 MAPPER WIRED IN
    return SettingsMapper.toDeviceRevocationResponse({ deviceId });
  },

  deleteAccount: async (userId, bodyData = {}) => {
    const sanitizedData = SettingsDTO.deleteAccountDto(bodyData);

    if (!userId || !sanitizedData.password) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "Password verification is required for account deletion.",
        [],
        ERROR_CODES.SETTINGS_011 || "SETTINGS_011"
      );
    }

    // Calculate 30-day grace period end date
    const gracePeriodEndsAt = new Date(
      Date.now() + (APP_CONSTANTS.SETTINGS.ACCOUNT_DELETE_GRACE_DAYS || 30) * 24 * 60 * 60 * 1000
    );

    // Emit event to schedule cleanup job and notify queues
    eventBus.emit(EVENT_CONSTANTS.USER.DELETED, {
      userId,
      reason: sanitizedData.reason,
      gracePeriodEndsAt: gracePeriodEndsAt.toISOString(),
      timestamp: new Date().toISOString(),
    });

    logger.warn(`⚠️ Account deletion scheduled for user ${userId}. Grace period ends: ${gracePeriodEndsAt.toISOString()}`);

    return SettingsMapper.toAccountDeletionResponse({
      gracePeriodEndsAt: gracePeriodEndsAt.toISOString(),
    });
  },

  // ==========================================
  // Private Helper Methods
  // ==========================================

  /**
   * Internal DRY pipeline for handling section updates.
   */
  _updateSectionHandler: async ({ userId, sectionName, updatePayload, repoMethod, eventConstant, mapperMethod }) => {
    if (!userId) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "User ID is required.",
        [],
        ERROR_CODES.SETTINGS_002
      );
    }

    // 1. Rate Limit Check
    const isAllowed = await cacheService.checkSettingsUpdateLimit(userId);
    if (!isAllowed) {
      throw new ApiError(
        STATUS_CODES.TOO_MANY_REQUESTS,
        "Too many settings updates. Please slow down.",
        [],
        ERROR_CODES.SYS_002 || "SYS_002"
      );
    }

    // Payload is already sanitized by the DTO before entering this handler!
    if (!updatePayload || Object.keys(updatePayload).length === 0) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        "No valid fields provided for update.",
        [],
        ERROR_CODES.SETTINGS_002
      );
    }

    // 3. Update Database
    const updatedSettings = await repoMethod(userId, updatePayload);

    if (!updatedSettings) {
      throw new ApiError(
        STATUS_CODES.NOT_FOUND,
        `Failed to update ${sectionName} settings.`,
        [],
        ERROR_CODES.SETTINGS_001
      );
    }

    // 4. Invalidate & Refresh Cache
    await cacheService.invalidateUserSettingsCache(userId);
    await cacheService.setUserSettingsCache(userId, updatedSettings);

    // 5. Emit Specific Event (if present) + Generic SETTINGS.UPDATED Event
    if (eventConstant) {
      eventBus.emit(eventConstant, {
        userId,
        ...updatePayload,
        timestamp: new Date().toISOString(),
      });
    }

    eventBus.emit(EVENT_CONSTANTS.SETTINGS.UPDATED, {
      userId,
      section: sectionName,
      data: updatePayload,
      timestamp: new Date().toISOString(),
    });

    logger.info(`✅ Settings section [${sectionName}] updated for user: ${userId}`);
    
    // 🔥 MAPPER WIRED IN: Ensure the returned data is formatted correctly for the frontend
    return mapperMethod ? mapperMethod(updatedSettings[sectionName] || updatedSettings) : updatedSettings;
  },
};

module.exports = SettingsService;