const SettingsService = require("../services/settingsService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// 🔥 FIXED: Actively using API_MESSAGES
const { STATUS_CODES, API_MESSAGES } = require("../constants");
// Private helper to extract user ID safely across various JWT payload formats
const getUserId = (req) => req.user?._id || req.user?.userId || req.user?.id;

// ==========================================
// 1. CORE SETTINGS LOOKUP
// ==========================================

/**
 * GET /api/v1/settings
 * Retrieves complete settings for the authenticated user.
 */
const getUserSettings = asyncHandler(async (req, res) => {
  // Handle possible JWT structures 
  const userId = getUserId(req);
  
  const settings = await SettingsService.getUserSettings(userId);
  
  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, settings, API_MESSAGES.SETTINGS_FETCHED));
});

// ==========================================
// 2. ATOMIC SECTION UPDATES (Teacher's Spec)
// ==========================================

/**
 * PATCH /api/v1/settings/privacy
 */
const updatePrivacy = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const updatedData = await SettingsService.updatePrivacySettings(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedData, API_MESSAGES.PRIVACY_UPDATED));
});

/**
 * PATCH /api/v1/settings/notifications
 */
const updateNotifications = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const updatedData = await SettingsService.updateNotificationSettings(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedData, API_MESSAGES.NOTIFICATION_SETTINGS_UPDATED));
});

/**
 * PATCH /api/v1/settings/chat
 */
const updateChat = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const updatedData = await SettingsService.updateChatSettings(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedData, API_MESSAGES.CHAT_SETTINGS_UPDATED));
});

/**
 * PATCH /api/v1/settings/appearance
 */
const updateAppearance = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const updatedData = await SettingsService.updateAppearanceSettings(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedData, API_MESSAGES.APPEARANCE_UPDATED));
});

/**
 * PATCH /api/v1/settings/security
 */
const updateSecurity = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const updatedData = await SettingsService.updateSecuritySettings(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedData, API_MESSAGES.SECURITY_UPDATED));
});

/**
 * POST /api/v1/settings/reset
 * Resets all settings to system defaults.
 */
const resetSettings = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const resetData = await SettingsService.resetSettings(userId);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, resetData, API_MESSAGES.SETTINGS_RESET));
});

// ==========================================
// 🔥 3. FUTURE NEEDS (Account & Storage Operations)
// ==========================================

/**
 * PATCH /api/v1/settings/data-storage
 * FUTURE NEED: Controls media upload quality and low-data calling.
 */
const updateDataAndStorage = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const updatedData = await SettingsService.updateDataAndStorageSettings(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, updatedData, API_MESSAGES.DATA_STORAGE_UPDATED));
});

/**
 * POST /api/v1/settings/export-data
 * FUTURE NEED: Requests GDPR data export (JSON/HTML). 24h cooldown applied in Service.
 */
const requestDataExport = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const result = await SettingsService.requestDataExport(userId, req.body);

  return res
    .status(STATUS_CODES.ACCEPTED) 
    .json(new ApiResponse(STATUS_CODES.ACCEPTED, result, API_MESSAGES.DATA_EXPORT_INITIATED));
});

/**
 * POST /api/v1/settings/revoke-session
 * FUTURE NEED: Remotely logs out another specific device.
 */
const revokeSession = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const result = await SettingsService.revokeSession(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SUCCESS));
});

/**
 * POST /api/v1/settings/delete-account
 * FUTURE NEED: Schedules account deletion with password verification and grace period.
 */
const deleteAccount = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const result = await SettingsService.deleteAccount(userId, req.body);

  return res
    .status(STATUS_CODES.OK)
    .json(new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SUCCESS));
});

// 🔥 Exporting matching your preferred style 
module.exports = {
  getUserSettings,
  updatePrivacy,
  updateNotifications,
  updateChat,
  updateAppearance,
  updateSecurity,
  resetSettings,
  updateDataAndStorage,
  requestDataExport,
  revokeSession,
  deleteAccount
};