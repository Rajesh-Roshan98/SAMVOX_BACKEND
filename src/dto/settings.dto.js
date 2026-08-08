const SanitizeData = require("../utils/sanitizeData");

/**
 * Settings Data Transfer Objects (DTO)
 * Prevents Mass Assignment Vulnerabilities by explicitly picking allowed fields.
 * Supports partial updates for PATCH requests.
 */

// Helper utility to pick only defined properties from the payload
// Helper utility to pick and sanitize defined properties from the payload
const pickDefined = (obj, keys) => {
  const extracted = keys.reduce((acc, key) => {
    if (obj && Object.prototype.hasOwnProperty.call(obj, key) && obj[key] !== undefined && obj[key] !== null) {
      acc[key] = obj[key];
    }
    return acc;
  }, {});

  // 🔥 Pass the final extracted object through your sanitizer
  return SanitizeData ? SanitizeData.cleanObject(extracted) : extracted;
};

const SettingsDTO = {
  // ==========================================
  // INPUT DTOs (For sanitizing incoming PATCH requests)
  // ==========================================

  /**
   * Sanitizes payload for PATCH /api/v1/settings/privacy
   */
  privacySettingsDto: (data = {}) => {
    return pickDefined(data, [
      "showOnlineStatus",
      "showLastSeen",
      "readReceipts",
      "profilePhotoVisibility",
      "bioVisibility",
      "groupInvites",
      "friendRequests",
      "messageRequests",
      "disappearingMessagesDefault"
    ]);
  },

  /**
   * Sanitizes payload for PATCH /api/v1/settings/notifications
   */
  notificationSettingsDto: (data = {}) => {
    return pickDefined(data, [
      "pushNotifications",
      "messageNotifications",
      "groupNotifications",
      "mentionNotifications",
      "emailNotifications",
      "securityAlerts",
      "sound",
      "vibration",
      "showPreview"
    ]);
  },

  /**
   * Sanitizes payload for PATCH /api/v1/settings/chat
   */
  chatSettingsDto: (data = {}) => {
    return pickDefined(data, [
      "autoDownloadImages",
      "autoDownloadVideos",
      "autoDownloadDocuments",
      "autoDownloadAudio",
      "enterToSend",
      "typingIndicators",
      "linkPreview",
      "wallpaper",
      "fontSize"
    ]);
  },

  /**
   * Sanitizes payload for PATCH /api/v1/settings/appearance
   */
  appearanceSettingsDto: (data = {}) => {
    return pickDefined(data, [
      "theme", 
      "language", 
      "timeFormat"
    ]);
  },

  /**
   * Sanitizes payload for PATCH /api/v1/settings/security
   */
  securitySettingsDto: (data = {}) => {
    return pickDefined(data, [
      "twoFactorEnabled",
      "loginAlerts",
      "deviceNotifications",
      "sessionTimeout"
    ]);
  },

  /**
   * 🔥 FUTURE-PROOF: Sanitizes payload for PATCH /api/v1/settings/data-storage
   */
  dataStorageSettingsDto: (data = {}) => {
    return pickDefined(data, [
      "mediaUploadQuality", 
      "lowDataUsageCalls"
    ]);
  },

  /**
   * Sanitizes payload for Data Export Request
   */
  requestDataExportDto: (data = {}) => {
    return pickDefined(data, ["format"]);
  },

  /**
   * Sanitizes payload for Revoking a Device Session
   */
  revokeDeviceDto: (data = {}) => {
    return pickDefined(data, ["deviceId"]);
  },

  /**
   * Sanitizes payload for Account Deletion
   */
  deleteAccountDto: (data = {}) => {
    return pickDefined(data, ["password", "reason"]);
  },

  // ==========================================
  // OUTPUT DTO (For sanitizing responses before sending to client)
  // Note: Detailed output mapping also happens in mappers/settingsMapper.js
  // ==========================================
  
  /**
   * Cleans the Mongoose document before sending to the client.
   * Strips internal __v and standardizes the output structure.
   */
  settingsResponseDto: (settingsDoc) => {
    if (!settingsDoc) return null;

    const settings = settingsDoc.toObject ? settingsDoc.toObject() : settingsDoc;

    return {
      userId: settings.userId,
      privacy: settings.privacy || {},
      notifications: settings.notifications || {},
      chat: settings.chat || {},
      appearance: settings.appearance || {},
      security: settings.security || {},
      dataAndStorage: settings.dataAndStorage || {}, // Added for completeness based on defaults
      updatedAt: settings.updatedAt
    };
  }
};

module.exports = SettingsDTO;