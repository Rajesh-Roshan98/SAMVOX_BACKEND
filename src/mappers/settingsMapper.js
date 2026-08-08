const { APP_CONSTANTS } = require("../constants");

/**
 * Settings Module Mappers
 * Formats outgoing database documents into clean, frontend-ready JSON objects.
 * Safely strips internal MongoDB fields and provides reliable fallbacks.
 */
const SettingsMapper = {
  // ==========================================
  // FULL SETTINGS MAPPER
  // ==========================================
  
  /**
   * Maps the complete Settings document for the initial frontend load.
   */
  toSettingsResponse: (settingsDoc) => {
    if (!settingsDoc) return null;

    // Convert Mongoose doc to plain object if necessary
    const settings = settingsDoc.toObject ? settingsDoc.toObject() : settingsDoc;

    return {
      userId: settings.userId.toString(),
      privacy: SettingsMapper.toPrivacyResponse(settings.privacy),
      notifications: SettingsMapper.toNotificationResponse(settings.notifications),
      chat: SettingsMapper.toChatResponse(settings.chat),
      appearance: SettingsMapper.toAppearanceResponse(settings.appearance),
      security: SettingsMapper.toSecurityResponse(settings.security),
      dataAndStorage: SettingsMapper.toDataStorageResponse(settings.dataAndStorage),
      updatedAt: settings.updatedAt ? settings.updatedAt.toISOString() : null,
    };
  },

  // ==========================================
  // GRANULAR SUB-MAPPERS (For PATCH route responses)
  // ==========================================

  /**
   * Safe output view for privacy-specific settings updates.
   */
  toPrivacyResponse: (privacy = {}) => {
    const defaults = APP_CONSTANTS.DEFAULTS.SETTINGS.privacy;
    return {
      showOnlineStatus: privacy.showOnlineStatus ?? defaults.showOnlineStatus,
      showLastSeen: privacy.showLastSeen ?? defaults.showLastSeen,
      readReceipts: privacy.readReceipts ?? defaults.readReceipts,
      profilePhotoVisibility: privacy.profilePhotoVisibility ?? defaults.profilePhotoVisibility,
      bioVisibility: privacy.bioVisibility ?? defaults.bioVisibility,
      groupInvites: privacy.groupInvites ?? defaults.groupInvites,
      friendRequests: privacy.friendRequests ?? defaults.friendRequests,
      messageRequests: privacy.messageRequests ?? defaults.messageRequests,
      disappearingMessagesDefault: privacy.disappearingMessagesDefault ?? defaults.disappearingMessagesDefault,
    };
  },

  /**
   * Safe output view for notification-specific settings updates.
   */
  toNotificationResponse: (notifications = {}) => {
    const defaults = APP_CONSTANTS.DEFAULTS.SETTINGS.notifications;
    return {
      pushNotifications: notifications.pushNotifications !== undefined ? notifications.pushNotifications : defaults.pushNotifications,
      messageNotifications: notifications.messageNotifications !== undefined ? notifications.messageNotifications : defaults.messageNotifications,
      groupNotifications: notifications.groupNotifications !== undefined ? notifications.groupNotifications : defaults.groupNotifications,
      mentionNotifications: notifications.mentionNotifications !== undefined ? notifications.mentionNotifications : defaults.mentionNotifications,
      emailNotifications: notifications.emailNotifications !== undefined ? notifications.emailNotifications : defaults.emailNotifications,
      securityAlerts: notifications.securityAlerts !== undefined ? notifications.securityAlerts : defaults.securityAlerts,
      sound: notifications.sound !== undefined ? notifications.sound : defaults.sound,
      vibration: notifications.vibration !== undefined ? notifications.vibration : defaults.vibration,
      showPreview: notifications.showPreview !== undefined ? notifications.showPreview : defaults.showPreview,
    };
  },

  /**
   * Safe output view for chat-specific settings updates.
   */
  toChatResponse: (chat = {}) => {
    const defaults = APP_CONSTANTS.DEFAULTS.SETTINGS.chat;
    return {
      autoDownloadImages: chat.autoDownloadImages !== undefined ? chat.autoDownloadImages : defaults.autoDownloadImages,
      autoDownloadVideos: chat.autoDownloadVideos !== undefined ? chat.autoDownloadVideos : defaults.autoDownloadVideos,
      autoDownloadDocuments: chat.autoDownloadDocuments !== undefined ? chat.autoDownloadDocuments : defaults.autoDownloadDocuments,
      autoDownloadAudio: chat.autoDownloadAudio !== undefined ? chat.autoDownloadAudio : defaults.autoDownloadAudio,
      enterToSend: chat.enterToSend !== undefined ? chat.enterToSend : defaults.enterToSend,
      typingIndicators: chat.typingIndicators !== undefined ? chat.typingIndicators : defaults.typingIndicators,
      linkPreview: chat.linkPreview !== undefined ? chat.linkPreview : defaults.linkPreview,
      wallpaper: chat.wallpaper ?? defaults.wallpaper,
      fontSize: chat.fontSize ?? defaults.fontSize,
    };
  },

  /**
   * Safe output view for appearance-specific settings updates.
   */
  toAppearanceResponse: (appearance = {}) => {
    const defaults = APP_CONSTANTS.DEFAULTS.SETTINGS.appearance;
    return {
      theme: appearance.theme ?? defaults.theme,
      language: appearance.language ?? defaults.language,
      timeFormat: appearance.timeFormat ?? defaults.timeFormat,
    };
  },

  /**
   * Safe output view for security-specific settings updates.
   */
  toSecurityResponse: (security = {}) => {
    const defaults = APP_CONSTANTS.DEFAULTS.SETTINGS.security;
    return {
      twoFactorEnabled: security.twoFactorEnabled !== undefined ? security.twoFactorEnabled : defaults.twoFactorEnabled,
      loginAlerts: security.loginAlerts !== undefined ? security.loginAlerts : defaults.loginAlerts,
      deviceNotifications: security.deviceNotifications !== undefined ? security.deviceNotifications : defaults.deviceNotifications,
      sessionTimeout: security.sessionTimeout ?? defaults.sessionTimeout,
    };
  },

  /**
   * Safe output view for data and storage updates (Future Needs).
   */
  toDataStorageResponse: (dataStorage = {}) => {
    const defaults = APP_CONSTANTS.DEFAULTS.SETTINGS.dataAndStorage;
    return {
      mediaUploadQuality: dataStorage.mediaUploadQuality ?? defaults.mediaUploadQuality,
      lowDataUsageCalls: dataStorage.lowDataUsageCalls !== undefined ? dataStorage.lowDataUsageCalls : defaults.lowDataUsageCalls,
    };
  },

  // ==========================================
  // 🔥 FUTURE NEEDS: Advanced Account Settings Mappers
  // ==========================================

  /**
   * Maps the response metadata for a Data Export request.
   */
  toDataExportResponse: (exportMetadata = {}) => {
    return {
      status: exportMetadata.status || "processing",
      format: exportMetadata.format || "json",
      requestedAt: exportMetadata.requestedAt ? new Date(exportMetadata.requestedAt).toISOString() : new Date().toISOString(),
      estimatedCompletion: exportMetadata.estimatedCompletion ? new Date(exportMetadata.estimatedCompletion).toISOString() : null,
      downloadUrl: exportMetadata.downloadUrl || null
    };
  },

  /**
   * Maps the response after a device session is successfully revoked.
   */
  toDeviceRevocationResponse: (deviceData = {}) => {
    return {
      revokedDeviceId: deviceData.deviceId || null,
      revokedAt: new Date().toISOString(),
      status: "success"
    };
  },

  /**
   * Maps the response for an account deletion request, explicitly formatting the grace period.
   */
  toAccountDeletionResponse: (deletionData = {}) => {
    return {
      status: "scheduled_for_deletion",
      scheduledAt: new Date().toISOString(),
      gracePeriodEndsAt: deletionData.gracePeriodEndsAt ? new Date(deletionData.gracePeriodEndsAt).toISOString() : null,
      message: "Account scheduled for deletion. Login before the grace period ends to cancel."
    };
  }
};

module.exports = SettingsMapper;