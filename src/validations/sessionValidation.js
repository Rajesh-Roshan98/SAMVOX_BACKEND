const Joi = require("joi");
const { APP_CONSTANTS } = require("../constants");

// Helper schema for MongoDB ObjectIds
const objectIdSchema = Joi.string()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    "string.pattern.base": "Invalid session ID format. Must be a 24-character hex string."
});

const sessionValidation = {
  // ==========================================
  // 1. TOKEN ROTATION & REFRESH
  // ==========================================
  refreshTokenSchema: Joi.object({
    refreshToken: Joi.string()
      .trim()
      .required()
      .messages({
        "string.empty": "Refresh token is required",
        "any.required": "Refresh token is required"
      }),

    deviceId: Joi.string()
      .trim()
      .required()
      .messages({
        "string.empty": "Device ID is required for session identification",
        "any.required": "Device ID is required"
      }),

    deviceName: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100)
      .optional()
      .allow("", null)
  }),

  // ==========================================
  // 2. URL PARAMETER VALIDATION
  // ==========================================
  revokeSessionSchema: Joi.object({
    sessionId: objectIdSchema.required().messages({
      "any.required": "Session ID parameter is required"
    })
  }),

  // ==========================================
  // 3. DEVICE & SESSION REVOCATION
  // ==========================================
  logoutDeviceSchema: Joi.object({
    deviceId: Joi.string()
      .trim()
      .required()
      .messages({
        "string.empty": "Device ID is required to logout specific device",
        "any.required": "Device ID is required"
      })
  }),

  revokeOtherSessionsSchema: Joi.object({
    currentDeviceId: Joi.string()
      .trim()
      .required()
      .messages({
        "string.empty": "Current device ID is required to preserve active session",
        "any.required": "Current device ID is required"
      })
  }),

  // ==========================================
  // 🔥 NEW: 4. DEVICE MANAGEMENT
  // ==========================================
  updateSessionNameSchema: Joi.object({
    deviceName: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100)
      .required()
      .messages({
        "string.empty": "Device name cannot be empty",
        "string.max": `Device name cannot exceed ${APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100} characters`,
        "any.required": "Device name is required"
      })
  })
};

module.exports = sessionValidation;