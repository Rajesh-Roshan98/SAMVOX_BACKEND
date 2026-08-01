const Joi = require("joi");
const SanitizeData = require("../utils/sanitizeData");

const authValidation = {
  registerSchema: Joi.object({
    firstName: Joi.string()
      .trim()
      .min(2)
      .max(50)
      .custom((value) => SanitizeData.escapeHtml(value)) // 🔥 SANITIZED: Prevents XSS in name fields
      .required()
      .messages({
        "string.empty": "First name is required",
        "string.min": "First name must be at least 2 characters long",
      }),
    lastName: Joi.string()
      .trim()
      .min(2)
      .max(50)
      .custom((value) => SanitizeData.escapeHtml(value)) // 🔥 SANITIZED: Prevents XSS in name fields
      .required(),
    email: Joi.string().email().required().messages({
      "string.email": "Please provide a valid email address",
    }),
    password: Joi.string()
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
      .required()
      .messages({
        "string.pattern.base": "Password must be at least 8 characters and contain uppercase, lowercase, numbers, and special characters.",
      }),
  }),

  loginSchema: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
    deviceInfo: Joi.string()
      .custom((value) => SanitizeData.escapeHtml(value)) // 🔥 SANITIZED: Safe logging/display
      .optional(),
    ipAddress: Joi.string().optional(),
  }),
};

module.exports = authValidation;