const Joi = require("joi");
const SanitizeData = require("../utils/sanitizeData");
const { APP_CONSTANTS, MESSAGE_TYPES } = require("../constants");

const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/).message("Invalid ID format");
const BASE64_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

// 🔥 NEW: Dynamically grab all valid message types
const validMessageTypes = Object.values(MESSAGE_TYPES);

const messageValidation = {
  sendMessageSchema: Joi.object({
    targetId: objectId.required(),
    targetModel: Joi.string().valid(APP_CONSTANTS.TARGET_MODELS.CHAT, APP_CONSTANTS.TARGET_MODELS.GROUP).required(),

    // 🔥 UPDATED: Dynamically uses your MESSAGE_TYPES (No more hardcoded strings)
    type: Joi.string()
      .valid(...validMessageTypes)
      .default(MESSAGE_TYPES.TEXT),

    // E2EE metadata (ciphertext and iv are NEVER passed through escapeHtml)
    isEncrypted: Joi.boolean().default(false).optional(),
    encryptionVersion: Joi.number().integer().min(1).max(100).default(1).optional(),
    ciphertext: Joi.string()
      .pattern(BASE64_REGEX)
      .max(16384)
      .when("isEncrypted", {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional().allow(null, ""),
      }),
    iv: Joi.string()
      .pattern(BASE64_REGEX)
      .max(64)
      .when("isEncrypted", {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional().allow(null, ""),
      }),
    senderKeyId: Joi.number().integer().min(1).max(1000).optional().allow(null),
    mediaIv: Joi.string().pattern(BASE64_REGEX).max(64).optional().allow(null, ""),
    originalMimeType: Joi.string().max(150).optional().allow(null, ""),
    originalFileName: Joi.string().max(255).optional().allow(null, ""),
    originalSize: Joi.number().integer().min(0).optional().allow(null),

    // Content is required ONLY if the type is "text" and message is NOT encrypted
    content: Joi.string()
      .max(APP_CONSTANTS.VALIDATION.MESSAGE_MAX_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .when("isEncrypted", {
        is: true,
        then: Joi.optional().allow(""),
        otherwise: Joi.when("type", {
          is: MESSAGE_TYPES.TEXT,
          then: Joi.required().messages({ "string.empty": "Message cannot be empty" }),
          otherwise: Joi.optional().allow(""),
        }),
      }),

    // 🔥 UPDATED: Added Cloudinary URL length limits from constants
    mediaUrl: Joi.string()
      .uri({ scheme: ["http", "https"] })
      .max(APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH)
      .optional(),

    // ==========================================
    // 🔥 NEW: Phase 1, 2, & 3 Fields
    // ==========================================
    replyTo: objectId.optional(),
    forwardedFrom: objectId.optional(),

    // Mentions (Phase 2)
    mentions: Joi.array().items(objectId).optional(),

    // Multiple Attachments (Phase 2 requirement)
    // 🔥 UPDATED: Replaced 10 with central constant
    attachments: Joi.array()
      .items(
        Joi.object({
          url: Joi.string()
            .uri({ scheme: ["http", "https"] })
            .max(APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH)
            .required(),
          publicId: Joi.string().trim().min(1).optional(),
          resourceType: Joi.string().valid(APP_CONSTANTS.RESOURCE_TYPES.IMAGE, APP_CONSTANTS.RESOURCE_TYPES.VIDEO, APP_CONSTANTS.RESOURCE_TYPES.RAW).optional().default(APP_CONSTANTS.RESOURCE_TYPES.IMAGE),
          fileName: Joi.string().required(),
          mimeType: Joi.string().required(),
          size: Joi.number().required(),
          duration: Joi.number().optional(),
          iv: Joi.string().pattern(BASE64_REGEX).max(64).optional().allow(null, ""),
          originalMimeType: Joi.string().max(150).optional().allow(null, ""),
          originalFileName: Joi.string().max(255).optional().allow(null, ""),
          originalSize: Joi.number().integer().min(0).optional().allow(null),
        }),
      )
      .max(APP_CONSTANTS.MAX_MULTIPLE_FILES_COUNT)
      .optional(),

    // Media details for single files (preserves backward compatibility with your DB seeding)
    mediaDetails: Joi.object({
      publicId: Joi.string().trim().min(1).optional(),
      resourceType: Joi.string().valid(APP_CONSTANTS.RESOURCE_TYPES.IMAGE, APP_CONSTANTS.RESOURCE_TYPES.VIDEO, APP_CONSTANTS.RESOURCE_TYPES.RAW).optional().default(APP_CONSTANTS.RESOURCE_TYPES.IMAGE),
      fileName: Joi.string().optional(),
      mimeType: Joi.string().optional(),
      size: Joi.number().optional(),
      duration: Joi.number().optional(),
    }).optional(),

    // Location (Phase 3 requirement)
    location: Joi.object({
      lat: Joi.number().required(),
      lng: Joi.number().required(),
      address: Joi.string()
        .custom((value) => SanitizeData.escapeHtml(value))
        .optional(),
    }).when("type", { is: MESSAGE_TYPES.LOCATION, then: Joi.required() }),

    // Poll (Phase 3 requirement)
    // 🔥 UPDATED: Replaced 2 and 10 with central constants
    poll: Joi.object({
      question: Joi.string()
        .custom((value) => SanitizeData.escapeHtml(value))
        .required(),
      options: Joi.array().items(
        Joi.string()
          .custom((value) => SanitizeData.escapeHtml(value))
          .required()
      )
        .min(APP_CONSTANTS.VALIDATION.POLL_MIN_OPTIONS)
        .max(APP_CONSTANTS.VALIDATION.POLL_MAX_OPTIONS)
        .required(),
    }).when("type", { is: MESSAGE_TYPES.POLL, then: Joi.required() }),

    // Self Destruct Message Toggle (Phase 3)
    isDisappearing: Joi.boolean().default(false),
    // 🔥 NEW: Dynamic expiration validation
    expiresIn: Joi.number()
      .valid(...APP_CONSTANTS.VALIDATION.ALLOWED_EXPIRATIONS_HOURS)
      .when("isDisappearing", {
        is: true,
        then: Joi.required().messages({
          "any.required": "expiresIn is required when isDisappearing is true",
          "any.only": "expiresIn must be 24, 168, or 2160 hours",
        }),
        otherwise: Joi.forbidden(),
      }),
  }),

  // ==========================================
  // 🔥 NEW: Additional Schemas (Teacher's Spec)
  // ==========================================

  editMessageSchema: Joi.object({
    isEncrypted: Joi.boolean().default(false).optional(),
    encryptionVersion: Joi.number().integer().min(1).max(100).default(1).optional(),
    ciphertext: Joi.string()
      .pattern(BASE64_REGEX)
      .max(16384)
      .when("isEncrypted", {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional().allow(null, ""),
      }),
    iv: Joi.string()
      .pattern(BASE64_REGEX)
      .max(64)
      .when("isEncrypted", {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional().allow(null, ""),
      }),
    senderKeyId: Joi.number().integer().min(1).max(1000).optional().allow(null),
    mediaIv: Joi.string().pattern(BASE64_REGEX).max(64).optional().allow(null, ""),
    originalMimeType: Joi.string().max(150).optional().allow(null, ""),
    originalFileName: Joi.string().max(255).optional().allow(null, ""),
    originalSize: Joi.number().integer().min(0).optional().allow(null),
    content: Joi.string()
      .max(APP_CONSTANTS.VALIDATION.MESSAGE_MAX_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .when("isEncrypted", {
        is: true,
        then: Joi.optional().allow(""),
        otherwise: Joi.required().messages({
          "string.empty": "Message content cannot be empty when editing",
        }),
      }),
  }),

  deleteMessageSchema: Joi.object({
    deletedForEveryone: Joi.boolean().default(false),
  }),

  reactionSchema: Joi.object({
    emoji: Joi.string().max(32).required().messages({
      "string.empty": "Emoji character is required",
      "string.max": "Invalid emoji reaction length",
    }),
  }),

  searchMessageSchema: Joi.object({
    query: Joi.string().required(),
    targetId: objectId.optional(), // Optional: if provided, limits search to a specific chat
    targetModel: Joi.string().valid(APP_CONSTANTS.TARGET_MODELS.CHAT, APP_CONSTANTS.TARGET_MODELS.GROUP).optional(), // 🔥 FIX: Added targetModel
    page: Joi.number().min(1).default(APP_CONSTANTS.DEFAULT_PAGE),
    limit: Joi.number()
      .min(1)
      .max(APP_CONSTANTS.MAX_LIMIT)
      .default(APP_CONSTANTS.DEFAULT_LIMIT),
  }),

  pinMessageSchema: Joi.object({
    pinned: Joi.boolean().required(),
  }),

  // ==========================================
  // 🔥 ADDED: Validation for New Controller Routes
  // ==========================================

  starMessageSchema: Joi.object({
    starred: Joi.boolean().required().messages({
      "any.required": "Starred status (true/false) is required",
    }),
  }),

  removeReactionSchema: Joi.object({
    emoji: Joi.string().max(32).required().messages({
      "string.empty": "Emoji character is required to remove it",
      "string.max": "Invalid emoji reaction length",
    }),
  }),

  targetIdParamSchema: Joi.object({
    targetId: objectId.required(),
  }),

  getMessagesQuerySchema: Joi.object({
    page: Joi.number().min(1).default(APP_CONSTANTS.DEFAULT_PAGE),
    limit: Joi.number()
      .min(1)
      .max(APP_CONSTANTS.MAX_LIMIT)
      .default(APP_CONSTANTS.DEFAULT_LIMIT),
  }),

  messageIdParamSchema: Joi.object({
    messageId: objectId.required(),
  }),
};

module.exports = messageValidation;