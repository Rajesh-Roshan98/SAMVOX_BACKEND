const Joi = require("joi");
const { APP_CONSTANTS, API_MESSAGES } = require("../constants");

// Strict RFC-compliant email regex: requires valid user, valid domain, and a recognized TLD (rejects fake TLDs like .abc)
const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@([a-zA-Z0-9-]+\.)+(com|org|net|edu|gov|mil|info|biz|io|ai|co|app|dev|tech|me|cloud|online|site|live|pro|xyz|store|shop|club|design|team|email|[a-z]{2})$/i;

// Strict Password regex: 8-16 chars, at least one letter, one number, and one special character
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*?&#^()_\-+=\[\]{}|:;<>,.~`])[A-Za-z\d@$!%*?&#^()_\-+=\[\]{}|:;<>,.~`]{8,16}$/;

// Reusable schemas for common fields to keep code DRY
const emailSchema = Joi.string()
  .trim()
  .lowercase()
  .pattern(STRICT_EMAIL_REGEX)
  .required()
  .messages({
    "string.empty": "Email address is required",
    "string.pattern.base": "Please enter a valid email address with a recognized domain (e.g., user@example.com)",
    "any.required": "Email address is required"
  });

const passwordSchema = Joi.string()
  .min(APP_CONSTANTS.AUTH.PASSWORD_MIN_LENGTH)
  .max(APP_CONSTANTS.AUTH.PASSWORD_MAX_LENGTH)
  .pattern(PASSWORD_REGEX)
  .required()
  .messages({
    "string.empty": "Password is required",
    "string.min": `Password must be at least ${APP_CONSTANTS.AUTH.PASSWORD_MIN_LENGTH} characters long`,
    "string.max": `Password cannot exceed ${APP_CONSTANTS.AUTH.PASSWORD_MAX_LENGTH} characters`,
    "string.pattern.base": "Password must be 8-16 characters and contain a mix of letters, numbers, and special characters",
    "any.required": "Password is required"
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
      .min(APP_CONSTANTS.VALIDATION.NAME_MIN_LENGTH)
      .max(APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH)
      .required()
      .messages({
        "string.empty": "Full name is required",
        "string.min": `Full name must be at least ${APP_CONSTANTS.VALIDATION.NAME_MIN_LENGTH} characters long`,
        "string.max": API_MESSAGES.VALIDATION.NAME_TOO_LONG(
          APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH
        ),
        "any.required": "Full name is required"
      }),

    username: Joi.string()
      .trim()
      .lowercase()
      .min(APP_CONSTANTS.VALIDATION?.USERNAME_MIN_LENGTH) 
      .max(APP_CONSTANTS.VALIDATION?.USERNAME_MAX_LENGTH) 
      .pattern(/^[a-z0-9_]+$/)
      .optional()
      .allow("", null)
      .messages({
        "string.min": "Username must be at least 3 characters long",
        "string.max": "Username cannot exceed 30 characters",
        "string.pattern.base": "Username can only contain lowercase letters, numbers, and underscores",
      }),

    email: emailSchema,

    password: passwordSchema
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
      }),
    deviceId: Joi.string().trim().optional().allow("", null),
    deviceName: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100)
      .optional()
      .allow("", null),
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

    newPassword: passwordSchema
  }),

  changePassword: Joi.object({
    currentPassword: Joi.string()
      .required()
      .messages({
        "string.empty": "Current password is required",
        "any.required": "Current password is required"
      }),

    newPassword: passwordSchema
  }),

  // ==========================================
  // 4. TWO-FACTOR AUTHENTICATION (2FA) & OAUTH
  // ==========================================

  confirm2FA: Joi.object({
    otp: otpSchema,
  }),

  disable2FA: Joi.object({
    password: Joi.string().optional().allow("", null),
    otp: Joi.string().trim().length(APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH).pattern(/^\d+$/).optional(),
  }).or("password", "otp"),

  verify2FA: Joi.object({
    mfaToken: Joi.string().trim().required().messages({
      "string.empty": "2FA challenge token is required",
      "any.required": "2FA challenge token is required",
    }),
    otp: otpSchema,
    deviceId: Joi.string().trim().required(),
    deviceName: Joi.string().trim().max(APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100).optional().allow("", null),
  }),

  oauthLogin: Joi.object({
    code: Joi.string().trim().optional(),
    idToken: Joi.string().trim().optional(),
    deviceId: Joi.string().trim().required().messages({
      "string.empty": "Device ID is required for multi-device session management",
      "any.required": "Device ID is required",
    }),
    deviceName: Joi.string().trim().max(APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100).optional().allow("", null),
  }).or("code", "idToken"),

  githubOAuth: Joi.object({
    code: Joi.string().trim().required().messages({
      "string.empty": "GitHub authorization code is required",
      "any.required": "GitHub authorization code is required",
    }),
    deviceId: Joi.string().trim().required().messages({
      "string.empty": "Device ID is required for multi-device session management",
      "any.required": "Device ID is required",
    }),
    deviceName: Joi.string().trim().max(APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH || 100).optional().allow("", null),
  }),

  verifyIdentity: Joi.object({
    method: Joi.string().valid("password", "otp").default("password").optional(),
    password: Joi.when("method", {
      is: "otp",
      then: Joi.string().optional().allow("", null),
      otherwise: Joi.string().required().messages({
        "string.empty": "Current password is required to verify your identity",
        "any.required": "Current password is required to verify your identity",
      }),
    }),
    otp: Joi.when("method", {
      is: "otp",
      then: otpSchema,
      otherwise: Joi.string().optional().allow("", null),
    }),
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