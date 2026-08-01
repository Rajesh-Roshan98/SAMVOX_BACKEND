const Joi = require("joi");
const { APP_CONSTANTS } = require("../constants"); // 🔥 NEW: Importing constants for single-source-of-truth limits
const SanitizeData = require("../utils/sanitizeData");

// 🔥 EXISTING LOGIC PRESERVED
// Reusable MongoDB ObjectId validator
const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/).message("Invalid ID format");

const chatValidation = {
  
  // 1. Direct Chat Creation
  createDirectChatSchema: Joi.object({
    targetUserId: objectId.required(),
  }),

  // 2. Group Chat Creation (As per Chat Validation Schemas section)
  createGroupChatSchema: Joi.object({
    name: Joi.string()
      .trim()
      .min(APP_CONSTANTS.GROUP.MIN_NAME_LENGTH)
      .max(APP_CONSTANTS.GROUP.MAX_NAME_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .required(),
      
    members: Joi.array()
      .items(objectId)
      .min(1) // At least 1 member besides the creator
      // 🔥 NEW: Added protection against array payload attacks
      .max(APP_CONSTANTS.GROUP.MAX_MEMBERS) 
      .required(),

    // 🔥 NEW: Added optional metadata fields to match our Chat.js updates
    description: Joi.string()
      .trim()
      .max(APP_CONSTANTS.GROUP.MAX_DESCRIPTION_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .optional(),
      
    avatar: Joi.string()
      .trim()
      .max(APP_CONSTANTS.VALIDATION.GROUP_ICON_URL_MAX_LENGTH)
      .optional()
  }),

  // 3. Param Schema (For fetching, updating, or deleting by :chatId)
  chatIdParamSchema: Joi.object({
    chatId: objectId.required(),
  }),

  // 4. Chat List Query Schema (For pagination, search, and filtering)
  chatListQuerySchema: Joi.object({
    page: Joi.number()
      .integer()
      .min(1)
      .default(APP_CONSTANTS.DEFAULT_PAGE),
    
    limit: Joi.number()
      .integer()
      .min(1)
      .max(APP_CONSTANTS.MAX_LIMIT)
      .default(APP_CONSTANTS.DEFAULT_LIMIT),
    
    query: Joi.string()
      .trim()
      .allow("")
      .optional(),
      
    // Boolean filters for specific tabs/views as per Section 8
    archived: Joi.boolean().optional(),
    muted: Joi.boolean().optional(),
    pinned: Joi.boolean().optional()
  }),
};

module.exports = chatValidation;