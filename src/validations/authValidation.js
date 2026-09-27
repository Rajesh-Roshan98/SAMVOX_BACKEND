const Joi = require("joi");
const { APP_CONSTANTS, API_MESSAGES } = require("../constants");

// Reusable schemas for common fields to keep code DRY
const emailSchema = Joi.string()
  .trim()
  .email()
  .lowercase()
  .required()
  .messages({
    "string.empty": "Email address is required",
    "string.email": "Please enter a valid email address",
    "any.required": "Email address is required"
  });

const otpSchema = Joi.string()
  .trim()
  .length(APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH)
  .pattern(/^\d+$/)
  .required()
  .messages({
    "string.empty": "OTP code is required",
    "string.length": `OTP code must be exactly ${APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH} digits`,
    "string.pattern.base": "OTP code must contain numbers only",
    "any.required": "OTP code is required"
  });

const authValidation = {
  // ==========================================
  // 1. REGISTRATION & LOGIN
  // ==========================================

  register: Joi.object({
    name: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH)
      .optional()
      .allow("", null)
      .messages({
        "string.max": API_MESSAGES.VALIDATION.NAME_TOO_LONG(
          APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH
        )
      }),

    username: Joi.string()
      .trim()
      .lowercase()
      .min(APP_CONSTANTS.VALIDATION?.USERNAME_MIN_LENGTH) 
      .max(APP_CONSTANTS.VALIDATION?.USERNAME_MAX_LENGTH) 
      .pattern(/^[a-z0-9_]+$/)
      .required()
      .messages({
        "string.empty": "Username is required",
        "string.min": "Username must be at least 3 characters long",
        "string.max": "Username cannot exceed 30 characters",
        "string.pattern.base": "Username can only contain lowercase letters, numbers, and underscores",
        "any.required": "Username is required"
      }),

    email: emailSchema,

    password: Joi.string()
      .min(APP_CONSTANTS.AUTH.PASSWORD_MIN_LENGTH)
      .max(APP_CONSTANTS.AUTH.PASSWORD_MAX_LENGTH) // 🔥 Prevents Bcrypt CPU DoS
      .required()
      .messages({
        "string.empty": "Password is required",
        "string.min": "Password must be at least 8 characters long",
        "string.max": "Password cannot exceed 128 characters",
        "any.required": "Password is required"
      })
  }),

  login: Joi.object({
    identifier: Joi.string()
      .trim()
      .lowercase()
      .required()
      .messages({
        "string.empty": "Email or username is required",
        "any.required": "Email or username is required"
      }),

    password: Joi.string()
      .required()
      .messages({
        "string.empty": "Password is required",
        "any.required": "Password is required"
      }),

    deviceId: Joi.string()
      .trim()
      .required()
      .messages({
        "string.empty": "Device ID is required for multi-device session management",
        "any.required": "Device ID is required"
      }),

    deviceName: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100)
      .optional()
      .allow("", null)
  }),

  // ==========================================
  // 2. OTP & EMAIL VERIFICATION
  // ==========================================

  sendOtp: Joi.object({
    email: emailSchema,

    purpose: Joi.string()
      .trim()
      .valid(...Object.values(APP_CONSTANTS.AUTH.OTP_PURPOSES))
      .required()
      .messages({
        "string.empty": "OTP purpose is required",
        "any.only": "Invalid OTP purpose specified",
        "any.required": "OTP purpose is required"
      })
  }),

  verifyOtp: Joi.object({
    email: emailSchema,
    otp: otpSchema,
    purpose: Joi.string()
      .trim()
      .valid(...Object.values(APP_CONSTANTS.AUTH.OTP_PURPOSES))
      .required()
      .messages({
        "string.empty": "OTP purpose is required",
        "any.only": "Invalid OTP purpose specified",
        "any.required": "OTP purpose is required"
      })
  }),

  // ==========================================
  // 3. PASSWORD RESET & CHANGE
  // ==========================================

  forgotPassword: Joi.object({
    email: emailSchema
  }),

  resetPassword: Joi.object({
    email: emailSchema,
    otp: otpSchema, // 🔥 Reuses shared 6-digit numeric-only schema

    newPassword: Joi.string()
      .min(APP_CONSTANTS.AUTH.PASSWORD_MIN_LENGTH)
      .max(APP_CONSTANTS.AUTH.PASSWORD_MAX_LENGTH)
      .required()
      .messages({
        "string.empty": "New password is required",
        "string.min": "New password must be at least 8 characters long",
        "string.max": "New password cannot exceed 128 characters",
        "any.required": "New password is required"
      })
  }),

  changePassword: Joi.object({
    currentPassword: Joi.string()
      .required()
      .messages({
        "string.empty": "Current password is required",
        "any.required": "Current password is required"
      }),

    newPassword: Joi.string()
      .min(APP_CONSTANTS.AUTH.PASSWORD_MIN_LENGTH)
      .max(APP_CONSTANTS.AUTH.PASSWORD_MAX_LENGTH)
      .required()
      .messages({
        "string.empty": "New password is required",
        "string.min": "New password must be at least 8 characters long",
        "string.max": "New password cannot exceed 128 characters",
        "any.required": "New password is required"
      })
  }),

  // ==========================================
  // 4. TWO-FACTOR AUTHENTICATION (2FA)
  // ==========================================

  verify2FA: Joi.object({
    token: Joi.string()
      .trim()
      .length(APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH)
      .pattern(/^\d+$/)
      .required()
      .messages({
        "string.empty": "2FA verification code is required",
        "string.length": `2FA code must be exactly ${APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH} digits`,
        "string.pattern.base": "2FA code must contain numbers only",
        "any.required": "2FA verification code is required"
      })
  }),

  deleteAccount: Joi.object({
    password: Joi.string().required().messages({
      "string.empty": "Password is required to delete your account",
      "any.required": "Password is required to delete your account"
    }),
    reason: Joi.string().max(APP_CONSTANTS.VALIDATION.ACCOUNT_DELETE_REASON_MAX_LENGTH).optional().allow("", null)
  })
};

module.exports = authValidation;