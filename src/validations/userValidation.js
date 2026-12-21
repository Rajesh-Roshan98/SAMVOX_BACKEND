const Joi = require("joi");
const { APP_CONSTANTS } = require("../constants"); 

// Helper schema for MongoDB ObjectIds
const objectIdSchema = Joi.string().pattern(/^[0-9a-fA-F]{24}$/).messages({
  "string.pattern.base": "Invalid user ID format. Must be a 24-character hex string."
});

// Base schema for verifying URL params like /users/:id
const userIdParam = Joi.object({
  id: objectIdSchema.required().messages({
    "any.required": "User ID is required"
  })
});

// Strict Base64 validator (no HTML escaping — preserves raw Base64 characters)
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

const emailSchema = Joi.string()
  .email()
  .lowercase()
  .trim()
  .messages({
    "string.email": "Please provide a valid email address.",
    "string.empty": "Email address cannot be empty."
  });

const userValidation = {
  // ==========================================
  // 🔥 FIX 1: Exact Name (searchUsersSchema) + Min 2 Chars
  // ==========================================
  searchUsersSchema: Joi.object({
    query: Joi.string()
      .min(APP_CONSTANTS.VALIDATION.USER_SEARCH_MIN_LENGTH) // Strictly enforces 2 chars min
      .max(APP_CONSTANTS.VALIDATION.USER_SEARCH_MAX_LENGTH) // Max 50
      .required()
      .messages({
        "string.empty": "Search query cannot be empty",
        "string.min": `Search query must be at least ${APP_CONSTANTS.VALIDATION.USER_SEARCH_MIN_LENGTH} characters long`
      }),
    limit: Joi.number().integer().min(1).max(APP_CONSTANTS.USER.DIRECTORY_MAX_LIMIT).optional(),
    page: Joi.number().integer().min(1).optional()
  }),

  // ==========================================
  // 🔥 FIX 2: Added exact schemas required by Teacher
  // ==========================================
  userIdParamSchema: userIdParam,
  blockUserSchema: userIdParam, // Validates POST /users/:userId/block
  muteUserSchema: userIdParam,  // Validates POST /users/:userId/mute

  // ==========================================
  // PRESENCE & STATUS UPDATES (Future-Proofing)
  // ==========================================
  updatePresenceSchema: Joi.object({
    presenceStatus: Joi.string()
      .valid(...Object.values(APP_CONSTANTS.USER.PRESENCE_STATUS))
      .optional()
      .messages({
        "any.only": `Presence status must be one of: ${Object.values(APP_CONSTANTS.USER.PRESENCE_STATUS).join(", ")}`
      }),
    statusMessage: Joi.string()
      .max(APP_CONSTANTS.VALIDATION.STATUS_MESSAGE_MAX_LENGTH)
      .allow("", null)
      .optional()
  }).min(1).messages({
    "object.min": "You must provide at least one presence field to update."
  }),

  // ==========================================
  // PROFILE UPDATES
  // ==========================================
  updateProfileSchema: Joi.object({
    name: Joi.string()
      .min(APP_CONSTANTS.VALIDATION.NAME_MIN_LENGTH)
      .max(APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH)
      .optional(),
    email: emailSchema.optional(),
    bio: Joi.string()
      .max(APP_CONSTANTS.VALIDATION.BIO_MAX_LENGTH)
      .allow("", null)
      .optional(),
    avatar: Joi.string()
      .uri()
      .pattern(/res\.cloudinary\.com/i)
      .max(APP_CONSTANTS.VALIDATION.AVATAR_URL_MAX_LENGTH)
      .allow("", null)
      .optional()
      .messages({ "string.pattern.base": "Avatar must be a valid Cloudinary image URL" }),
    coverImage: Joi.string()
      .uri()
      .pattern(/res\.cloudinary\.com/i)
      .max(APP_CONSTANTS.VALIDATION.COVER_IMAGE_URL_MAX_LENGTH)
      .allow("", null)
      .optional()
      .messages({ "string.pattern.base": "Cover image must be a valid Cloudinary image URL" })
  }).min(1).messages({
    "object.min": "You must provide at least one profile field to update."
  }),

  // ==========================================
  // GENERAL PAGINATION
  // ==========================================
  paginationSchema: Joi.object({
    page: Joi.number()
      .integer()
      .min(1)
      .default(APP_CONSTANTS.DEFAULT_PAGE)
      .optional(),
    limit: Joi.number()
      .integer()
      .min(1)
      .max(APP_CONSTANTS.USER.DIRECTORY_MAX_LIMIT)
      .default(APP_CONSTANTS.USER.DIRECTORY_PAGE_LIMIT)
      .optional()
  }),

  // ==========================================
  // REPORT USER SCHEMA
  // ==========================================
  reportUserSchema: Joi.object({
    reason: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.REPORT_REASON_MAX_LENGTH)
      .required()
      .messages({
        "string.empty": "Report reason cannot be empty",
        "any.required": "Report reason is required"
      }),
    details: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.REPORT_DETAILS_MAX_LENGTH)
      .allow("", null)
      .optional()
  }),

  // ==========================================
  // E2EE PUBLIC KEY & ENCRYPTED BACKUP (Phase 1)
  // No escapeHtml() applied to preserve raw Base64 payloads
  // ==========================================
  publishPublicKeySchema: Joi.object({
    publicKey: Joi.string()
      .pattern(BASE64_REGEX)
      .min(32)
      .max(4096)
      .required()
      .messages({
        "string.pattern.base": "publicKey must be a valid Base64 SPKI string.",
        "any.required": "publicKey is required"
      }),
    keyVersion: Joi.number().integer().min(1).max(1000).default(1).optional(),
  }),

  keyBackupSchema: Joi.object({
    salt: Joi.string().pattern(BASE64_REGEX).min(16).max(256).required(),
    iv: Joi.string().pattern(BASE64_REGEX).min(12).max(128).required(),
    ciphertext: Joi.string().pattern(BASE64_REGEX).min(32).max(16384).required(),
    version: Joi.number().integer().min(1).max(1000).default(1).optional(),
    backupType: Joi.string()
      .valid("password", "pin", "recovery_code")
      .default("password")
      .optional(),
    slot: Joi.string()
      .valid("primary", "recovery")
      .default("primary")
      .optional(),
  }),
};

module.exports = userValidation;