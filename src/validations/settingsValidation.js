const Joi = require("joi");
const { APP_CONSTANTS } = require("../constants");

// ==========================================
// Helper schema for MongoDB ObjectIds
// ==========================================
const objectIdSchema = Joi.string().pattern(/^[0-9a-fA-F]{24}$/).messages({
  "string.pattern.base": "Invalid user ID format. Must be a 24-character hex string."
});

// ==========================================
// Base schema for verifying URL params like /settings/:userId
// ==========================================
const userIdParam = Joi.object({
  userId: objectIdSchema.required().messages({
    "any.required": "User ID parameter is required"
  })
});

/**
 * Settings Validation Schemas
 * Uses Joi to strictly validate incoming PATCH requests against our App Constants.
 * We use `.min(1)` on objects to ensure the user is actually sending at least one field to update.
 */
const settingsValidation = {
  // ==========================================
  // URL Parameter Validation
  // ==========================================
  userIdParamSchema: userIdParam, // Validates routes like GET /settings/:userId or PATCH /settings/:userId/privacy

  // ==========================================
  // 1. Privacy Validation Schema
  // ==========================================
  updatePrivacySchema: Joi.object({
    showOnlineStatus: Joi.string().valid(...APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS).optional(),
    showLastSeen: Joi.string().valid(...APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS).optional(),
    readReceipts: Joi.boolean().optional(),
    profilePhotoVisibility: Joi.string().valid(...APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS).optional(),
    bioVisibility: Joi.string().valid(...APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS).optional(),
    groupInvites: Joi.string().valid(...APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS).optional(),
    friendRequests: Joi.string().valid(...APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS).optional(),
    messageRequests: Joi.string().valid(...APP_CONSTANTS.SETTINGS.PRIVACY_OPTIONS).optional(),
    disappearingMessagesDefault: Joi.string().valid(...APP_CONSTANTS.SETTINGS.DISAPPEARING_TIMERS).optional(),
    discoverableInSearch: Joi.boolean().optional(),
  }).min(1).messages({
    "object.min": "You must provide at least one privacy setting to update.",
  }),

  // ==========================================
  // 2. Notification Validation Schema
  // ==========================================
  updateNotificationSchema: Joi.object({
    pushNotifications: Joi.boolean().optional(),
    messageNotifications: Joi.boolean().optional(),
    groupNotifications: Joi.boolean().optional(),
    mentionNotifications: Joi.boolean().optional(),
    emailNotifications: Joi.boolean().optional(),
    securityAlerts: Joi.boolean().optional(),
    reEngagementEmails: Joi.boolean().optional(), // 🔥 7-Day Inactivity Digest Toggle (Rule 6)
    sound: Joi.boolean().optional(),
    vibration: Joi.boolean().optional(),
    showPreview: Joi.boolean().optional(),
  }).min(1).messages({
    "object.min": "You must provide at least one notification setting to update.",
  }),

  // ==========================================
  // 3. Chat Validation Schema
  // ==========================================
  updateChatSchema: Joi.object({
    autoDownloadImages: Joi.boolean().optional(),
    autoDownloadVideos: Joi.boolean().optional(),
    autoDownloadDocuments: Joi.boolean().optional(),
    autoDownloadAudio: Joi.boolean().optional(),
    enterToSend: Joi.boolean().optional(),
    typingIndicators: Joi.boolean().optional(),
    linkPreview: Joi.boolean().optional(),
    
    // Validates against preset options OR a valid URL string
    wallpaper: Joi.alternatives().try(
      Joi.string().valid(...APP_CONSTANTS.SETTINGS.WALLPAPER_OPTIONS),
      Joi.string().uri().max(APP_CONSTANTS.VALIDATION.WALLPAPER_MAX_LENGTH)
    ).optional().messages({
      "alternatives.match": "Wallpaper must be a preset option or a valid URL string.",
    }),
      
    fontSize: Joi.string().valid(...APP_CONSTANTS.SETTINGS.FONT_SIZES).optional(),
  }).min(1).messages({
    "object.min": "You must provide at least one chat setting to update.",
  }),

  // ==========================================
  // 4. Appearance Validation Schema
  // ==========================================
  updateAppearanceSchema: Joi.object({
    theme: Joi.string().valid(...APP_CONSTANTS.SETTINGS.THEMES).optional(),
    
    // Limits language strictly to what V1 supports
    language: Joi.string().valid(...APP_CONSTANTS.SETTINGS.SUPPORTED_LANGUAGES).optional().messages({
      "any.only": "Selected language is not supported in this version.",
    }),
    
    timeFormat: Joi.string().valid(...APP_CONSTANTS.SETTINGS.TIME_FORMATS).optional(),
  }).min(1).messages({
    "object.min": "You must provide at least one appearance setting to update.",
  }),

  // ==========================================
  // 5. Security Validation Schema
  // ==========================================
  updateSecuritySchema: Joi.object({
    loginAlerts: Joi.boolean().optional(),
    deviceNotifications: Joi.boolean().optional(),
    sessionTimeout: Joi.string().valid(...APP_CONSTANTS.SETTINGS.SESSION_TIMEOUTS).optional(),
  }).min(1).messages({
    "object.min": "You must provide at least one security setting to update.",
  }),

  // ==========================================
  // 6. Data & Storage Validation Schema (Future Need)
  // ==========================================
  updateDataStorageSchema: Joi.object({
    mediaUploadQuality: Joi.string().valid(...APP_CONSTANTS.SETTINGS.MEDIA_QUALITIES).optional(),
    lowDataUsageCalls: Joi.boolean().optional(),
  }).min(1).messages({
    "object.min": "You must provide at least one data/storage setting to update.",
  }),

  // ==========================================
  // 7. Reset Settings Schema
  // ==========================================
  // Reset endpoint is a POST request that shouldn't require a body, but if the client 
  // sends an empty object, this schema validates it correctly.
  resetSettingsSchema: Joi.object({
    confirmReset: Joi.boolean().optional() // Optional safety flag for frontend implementations
  }),

  // A. Request Data Export (GDPR Compliance — requires Step-Up Auth verification)
  requestDataExportSchema: Joi.object({
    format: Joi.string().valid(...APP_CONSTANTS.SETTINGS.EXPORT_FORMATS).default("html").optional(),
    verificationToken: Joi.string().trim().required().messages({
      "string.empty": "Identity verification is required before exporting your data.",
      "any.required": "Identity verification is required before exporting your data.",
    }),
  }),

};

module.exports = settingsValidation;