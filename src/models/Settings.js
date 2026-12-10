const mongoose = require("mongoose");
const { APP_CONSTANTS } = require("../constants");

const settingsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    // A. Privacy Settings
    privacy: {
      showOnlineStatus: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.showOnlineStatus,
      },
      showLastSeen: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.showLastSeen,
      },
      readReceipts: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.readReceipts,
      },
      profilePhotoVisibility: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.profilePhotoVisibility,
      },
      bioVisibility: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.bioVisibility,
      },
      groupInvites: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.groupInvites,
      },
      friendRequests: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.friendRequests,
      },
      messageRequests: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.messageRequests,
      },
      // 🔥 FUTURE NEED: Default disappearing message timer for new chats
      disappearingMessagesDefault: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.DISAPPEARING_TIMERS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.disappearingMessagesDefault
      },
      discoverableInSearch: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.privacy.discoverableInSearch,
      },
    },

    // B. Notification Settings
    notifications: {
      pushNotifications: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.pushNotifications,
      },
      messageNotifications: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.messageNotifications,
      },
      groupNotifications: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.groupNotifications,
      },
      mentionNotifications: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.mentionNotifications,
      },
      emailNotifications: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.emailNotifications,
      },
      securityAlerts: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.securityAlerts,  // 🔒 Mandatory security alerts
      },
      // 🔥 NEW: 7-Day Inactivity & Activity Digest Email Toggle (Rule 6)
      reEngagementEmails: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.reEngagementEmails ?? true,
      },
      sound: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.sound,
      },
      vibration: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.vibration,
      },
      showPreview: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.notifications.showPreview,
      },
    },

    // C. Chat Settings
    chat: {
      autoDownloadImages: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.autoDownloadImages,
      },
      autoDownloadVideos: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.autoDownloadVideos,
      },
      autoDownloadDocuments: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.autoDownloadDocuments,
      },
      autoDownloadAudio: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.autoDownloadAudio,
      },
      enterToSend: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.enterToSend,
      },
      typingIndicators: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.typingIndicators,
      },
      linkPreview: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.linkPreview,
      },
      wallpaper: {
        type: String,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.wallpaper,
      },
      fontSize: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.FONT_SIZES,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.chat.fontSize,
      },
    },

    // D. Security Settings
    security: {
      twoFactorEnabled: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.security.twoFactorEnabled,
      },
      loginAlerts: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.security.loginAlerts,
      },
      deviceNotifications: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.security.deviceNotifications,
      },
      sessionTimeout: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.SESSION_TIMEOUTS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.security.sessionTimeout,
      },
    },

    // E. Appearance Settings
    appearance: {
      theme: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.THEMES,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.appearance.theme,
      },
      language: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.SUPPORTED_LANGUAGES,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.appearance.language,
      },
      timeFormat: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.TIME_FORMATS,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.appearance.timeFormat,
      },
    },

    // 🔥 F. Data & Storage Settings (MISSING IN TEACHER'S SCHEMA)
    dataAndStorage: {
      mediaUploadQuality: {
        type: String,
        enum: APP_CONSTANTS.SETTINGS.MEDIA_QUALITIES,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.dataAndStorage.mediaUploadQuality,
      },
      lowDataUsageCalls: {
        type: Boolean,
        default: APP_CONSTANTS.DEFAULTS.SETTINGS.dataAndStorage.lowDataUsageCalls,
      },
    },
  },
  {
    timestamps: true,
    minimize: false,
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

module.exports = mongoose.model("Settings", settingsSchema);