const Joi = require("joi");
const {
  NOTIFICATION_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
  NOTIFICATION_STATUS,
  APP_CONSTANTS,
} = require("../constants");

// Helper schema for MongoDB ObjectIds matching userValidation.js pattern
const objectIdSchema = Joi.string()
  .pattern(/^[0-9a-fA-F]{24}$/)
  .messages({
    "string.pattern.base": "Invalid ID format. Must be a 24-character hex string.",
  });

// Base schema for verifying URL params like /notifications/:notificationId
const notificationIdParam = Joi.object({
  notificationId: objectIdSchema.required().messages({
    "any.required": "Notification ID is required in URL parameters",
  }),
});

const notificationValidation = {
  // ==========================================
  // INBOX & FEED QUERY PARAMS
  // ==========================================
  getNotificationsSchema: Joi.object({
    page: Joi.number()
      .integer()
      .min(1)
      .default(APP_CONSTANTS.DEFAULT_PAGE)
      .optional(),
    limit: Joi.number()
      .integer()
      .min(1)
      .max(APP_CONSTANTS.MAX_LIMIT)
      .default(APP_CONSTANTS.DEFAULT_LIMIT)
      .optional(),
    category: Joi.string()
      .valid(...Object.values(NOTIFICATION_CATEGORIES))
      .optional()
      .messages({
        "any.only": `Category must be one of: ${Object.values(NOTIFICATION_CATEGORIES).join(", ")}`,
      }),
    status: Joi.string()
      .valid(...Object.values(NOTIFICATION_STATUS))
      .optional()
      .messages({
        "any.only": `Status must be one of: ${Object.values(NOTIFICATION_STATUS).join(", ")}`,
      }),
    isRead: Joi.boolean().optional(),
    priority: Joi.string()
      .valid(...Object.values(NOTIFICATION_PRIORITIES))
      .optional()
      .messages({
        "any.only": `Priority must be one of: ${Object.values(NOTIFICATION_PRIORITIES).join(", ")}`,
      }),
    startDate: Joi.date().iso().optional(),
    endDate: Joi.date().iso().min(Joi.ref("startDate")).optional(),
    sortBy: Joi.string().valid("createdAt", "priority").default("createdAt").optional(),
    sortOrder: Joi.string().valid("asc", "desc").default("desc").optional(),
    includeDeleted: Joi.boolean().default(false).optional(),
  }),

  // ==========================================
  // URL PARAMETER SCHEMAS
  // ==========================================
  notificationIdParamSchema: notificationIdParam,
  markAsReadParamSchema: notificationIdParam,
  deleteNotificationParamSchema: notificationIdParam,

  // ==========================================
  // BATCH OPERATIONS (Read & Delete Multiple)
  // ==========================================
  markMultipleAsReadSchema: Joi.object({
    notificationIds: Joi.array()
      .items(objectIdSchema)
      .min(1)
      .max(APP_CONSTANTS.VALIDATION.NOTIFICATION_BATCH_MAX_COUNT)
      .required()
      .messages({
        "any.required": "notificationIds array is required",
        "array.min": "At least one notification ID must be provided",
        "array.max": `Cannot process more than ${APP_CONSTANTS.VALIDATION.NOTIFICATION_BATCH_MAX_COUNT} notifications at once`,
      }),
    category: Joi.string()
      .valid(...Object.values(NOTIFICATION_CATEGORIES))
      .optional(),
  }),

  deleteMultipleSchema: Joi.object({
    notificationIds: Joi.array()
      .items(objectIdSchema)
      .min(1)
      .max(APP_CONSTANTS.VALIDATION.NOTIFICATION_BATCH_MAX_COUNT)
      .required()
      .messages({
        "any.required": "notificationIds array is required",
        "array.min": "At least one notification ID must be provided",
        "array.max": `Cannot process more than ${APP_CONSTANTS.VALIDATION.NOTIFICATION_BATCH_MAX_COUNT} notifications at once`,
      }),
  }),

  // ==========================================
  // UNREAD COUNT QUERY SCHEMA
  // ==========================================
  unreadCountQuerySchema: Joi.object({
    category: Joi.string()
      .valid(...Object.values(NOTIFICATION_CATEGORIES))
      .optional()
      .messages({
        "any.only": `Category filter must be one of: ${Object.values(NOTIFICATION_CATEGORIES).join(", ")}`,
      }),
  }),
};

module.exports = notificationValidation;