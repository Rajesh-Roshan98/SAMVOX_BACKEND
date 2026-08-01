const Joi = require("joi");
const { APP_CONSTANTS } = require("../constants");
const SanitizeData = require("../utils/sanitizeData");

const profileValidation = {
  updateProfileSchema: Joi.object({
    // Matches the unified 'name' field in your controller
    name: Joi.string()
      .trim()
      .min(APP_CONSTANTS.VALIDATION.NAME_MIN_LENGTH)
      .max(APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH)
      .pattern(/^[a-zA-Z\s'-]+$/)  // 🔥 P2 FIX: Now allows hyphens and apostrophes
      .custom((value) => SanitizeData.escapeHtml(value))
      .messages({
        "string.pattern.base": "Name can only contain letters, spaces, hyphens, and apostrophes."
      })
      .optional(),

    // Replaces the manual Regex check in the controller
    username: Joi.string()
      .trim()
      .pattern(new RegExp(`^[a-zA-Z0-9_]{${APP_CONSTANTS.VALIDATION.USERNAME_MIN_LENGTH},${APP_CONSTANTS.VALIDATION.USERNAME_MAX_LENGTH}}$`))
      .message(`Username must be ${APP_CONSTANTS.VALIDATION.USERNAME_MIN_LENGTH}-${APP_CONSTANTS.VALIDATION.USERNAME_MAX_LENGTH} characters long and contain only letters, numbers, and underscores.`)
      .optional(),

    // Allow empty string to let users clear their bio
    bio: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.BIO_MAX_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .optional()
      .allow(""),

    // Ensures image fields are actually valid HTTP/HTTPS URLs
    avatar: Joi.string()
      .uri({ scheme: ["http", "https"] })
      .max(APP_CONSTANTS.VALIDATION.AVATAR_URL_MAX_LENGTH) // 🔥 Replaced magic number with constant
      .optional()
      .allow(""),

    coverImage: Joi.string()
      .uri({ scheme: ["http", "https"] })
      .max(APP_CONSTANTS.VALIDATION.COVER_IMAGE_URL_MAX_LENGTH) // 🔥 Replaced magic number with constant
      .optional()
      .allow(""),

  })
  .min(1) // Fails the request instantly if an empty {} object is sent
  .messages({
    "object.min": "No fields provided for update"
  }),

  getUserProfileParamSchema: Joi.object({
    username: Joi.string()
      .trim()
      .pattern(new RegExp(`^[a-zA-Z0-9_]{${APP_CONSTANTS.VALIDATION.USERNAME_MIN_LENGTH},${APP_CONSTANTS.VALIDATION.USERNAME_MAX_LENGTH}}$`))
      .message(`Username must be ${APP_CONSTANTS.VALIDATION.USERNAME_MIN_LENGTH}-${APP_CONSTANTS.VALIDATION.USERNAME_MAX_LENGTH} characters long and contain only letters, numbers, and underscores.`)
      .required()
  }),
};

module.exports = profileValidation;