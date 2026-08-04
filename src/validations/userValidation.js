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
    limit: Joi.number().integer().min(1).max(50).optional(),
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
      .valid(...APP_CONSTANTS.USER.PRESENCE_STATES)
      .optional()
      .messages({
        "any.only": `Presence status must be one of: ${APP_CONSTANTS.USER.PRESENCE_STATES.join(", ")}`
      }),
    statusMessage: Joi.string()
      .max(APP_CONSTANTS.VALIDATION.STATUS_MESSAGE_MAX_LENGTH)
      .allow("", null)
      .optional()
  }),

  // ==========================================
  // PROFILE UPDATES
  // ==========================================
  updateProfileSchema: Joi.object({
    name: Joi.string()
      .min(APP_CONSTANTS.VALIDATION.NAME_MIN_LENGTH)
      .max(APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH)
      .optional(),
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
  })
};

module.exports = userValidation;