const express = require("express");
const router = express.Router();

const settingsController = require("../controllers/settingsController");
const settingsValidation = require("../validations/settingsValidation");

const authMiddleware = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// Apply authentication and rate limiting to all settings routes
router.use(authMiddleware);
router.use(rateLimitMiddleware("settings"));

// ==========================================
// 1. CORE SETTINGS LOOKUP
// ==========================================

// GET /api/v1/settings - Get complete settings for the authenticated user
router.get("/", settingsController.getUserSettings);

// PATCH /api/v1/settings/privacy - Update privacy preferences
router.patch(
  "/privacy",
  validate(settingsValidation.updatePrivacySchema),
  settingsController.updatePrivacy
);

// PATCH /api/v1/settings/notifications - Update notification preferences
router.patch(
  "/notifications",
  validate(settingsValidation.updateNotificationSchema),
  settingsController.updateNotifications
);

// PATCH /api/v1/settings/chat - Update chat preferences
router.patch(
  "/chat",
  validate(settingsValidation.updateChatSchema),
  settingsController.updateChat
);

// PATCH /api/v1/settings/appearance - Update appearance preferences
router.patch(
  "/appearance",
  validate(settingsValidation.updateAppearanceSchema),
  settingsController.updateAppearance
);

// PATCH /api/v1/settings/security - Update security preferences
router.patch(
  "/security",
  validate(settingsValidation.updateSecuritySchema),
  settingsController.updateSecurity
);

// POST /api/v1/settings/reset - Reset user settings back to default values
router.post(
  "/reset",
  validate(settingsValidation.resetSettingsSchema),
  settingsController.resetSettings
);

// PATCH /api/v1/settings/data-storage - Update media upload quality and low-data usage settings
router.patch(
  "/data-storage",
  validate(settingsValidation.updateDataStorageSchema),
  settingsController.updateDataAndStorage
);

// POST /api/v1/settings/export-data - Request GDPR compliant user data export archive
router.post(
  "/export-data",
  rateLimitMiddleware("dataExport"),
  validate(settingsValidation.requestDataExportSchema),
  settingsController.requestDataExport
);

module.exports = router;