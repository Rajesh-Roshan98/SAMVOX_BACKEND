const express = require("express");
const router = express.Router();

const settingsController = require("../controllers/settingsController");
const settingsValidation = require("../validations/settingsValidation");

const authMiddleware = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const { settingsLimiter } = require("../middleware/rateLimitMiddleware");

// Apply authentication and rate limiting to all settings routes
router.use(authMiddleware);
router.use(settingsLimiter);

// ==========================================
// 1. CORE SETTINGS LOOKUP
// ==========================================

// GET /api/settings - Get complete settings for the authenticated user
router.get("/", settingsController.getUserSettings);

// PATCH /api/settings/privacy - Update privacy preferences
router.patch(
  "/privacy",
  validate(settingsValidation.updatePrivacySchema),
  settingsController.updatePrivacy
);

// PATCH /api/settings/notifications - Update notification preferences
router.patch(
  "/notifications",
  validate(settingsValidation.updateNotificationSchema),
  settingsController.updateNotifications
);

// PATCH /api/settings/chat - Update chat preferences
router.patch(
  "/chat",
  validate(settingsValidation.updateChatSchema),
  settingsController.updateChat
);

// PATCH /api/settings/appearance - Update appearance preferences
router.patch(
  "/appearance",
  validate(settingsValidation.updateAppearanceSchema),
  settingsController.updateAppearance
);

// PATCH /api/settings/security - Update security preferences
router.patch(
  "/security",
  validate(settingsValidation.updateSecuritySchema),
  settingsController.updateSecurity
);

// POST /api/settings/reset - Reset user settings back to default values
router.post(
  "/reset",
  validate(settingsValidation.resetSettingsSchema),
  settingsController.resetSettings
);

// PATCH /api/settings/data-storage - Update media upload quality and low-data usage settings
router.patch(
  "/data-storage",
  validate(settingsValidation.updateDataStorageSchema),
  settingsController.updateDataAndStorage
);

// POST /api/settings/export-data - Request GDPR compliant user data export archive
router.post(
  "/export-data",
  validate(settingsValidation.requestDataExportSchema),
  settingsController.requestDataExport
);

// POST /api/settings/revoke-session - Remotely revoke a specific active device session
router.post(
  "/revoke-session",
  validate(settingsValidation.revokeDeviceSchema),
  settingsController.revokeSession
);

// POST /api/settings/delete-account - Schedule account deletion with password verification & grace period
router.post(
  "/delete-account",
  validate(settingsValidation.deleteAccountSchema),
  settingsController.deleteAccount
);

module.exports = router;