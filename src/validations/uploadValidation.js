const Joi = require("joi");
const {APP_CONSTANTS} = require("../constants");
const SanitizeData = require("../utils/sanitizeData");

const uploadValidation = {
  // ==========================================
  // 1. Avatar Schema
  // ==========================================
  // Used if the frontend sends cropping data alongside the avatar image
  avatarMetadataSchema: Joi.object({
    cropX: Joi.number().integer().min(0).optional(),
    cropY: Joi.number().integer().min(0).optional(),
    cropWidth: Joi.number().integer().min(10).optional(),
    cropHeight: Joi.number().integer().min(10).optional(),
    avatarUrl: Joi.string().uri().max(APP_CONSTANTS.VALIDATION.AVATAR_URL_MAX_LENGTH).optional()
  }), // 🔥 FIXED: Removed .min(1) to allow pure image uploads

  // ==========================================
  // 2. Cover Image Schema
  // ==========================================
  coverSchema: Joi.object({
    coverUrl: Joi.string().uri().max(APP_CONSTANTS.VALIDATION.COVER_IMAGE_URL_MAX_LENGTH).optional()
  }), // 🔥 FIXED: Removed .min(1) to allow pure image uploads

  // ==========================================
  // 3. Chat Media Schema
  // ==========================================
  chatMediaSchema: Joi.object({
    url: Joi.string().uri().max(APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH).optional(),
    type: Joi.string().max(100).optional(),
    fileName: Joi.string().max(255).custom((value) => SanitizeData.escapeHtml(value)).optional(),
    size: Joi.number().positive().optional()
  }), // 🔥 FIXED: Removed .min(1)

  // ==========================================
  // 4. Voice Note Schema
  // ==========================================
  voiceSchema: Joi.object({
    audioUrl: Joi.string().uri().max(APP_CONSTANTS.VALIDATION.VOICE_URL_MAX_LENGTH).optional(),
    duration: Joi.number().min(0).optional()
  }), // 🔥 FIXED: Removed .min(1)

  // ==========================================
  // 5. Group Icon Schema (🔥 Requires Group ID)
  // ==========================================
  groupIconSchema: Joi.object({
    // 🔥 NEW: Replaced messy Regex with clean, readable MongoDB ID validation methods
    groupId: Joi.string().hex().length(24).required().messages({
      "string.hex": "Invalid Group ID format",
      "string.length": "Invalid Group ID format",
      "any.required": "Group ID is required to upload a group icon"
    }),
    iconUrl: Joi.string().uri().max(APP_CONSTANTS.VALIDATION.AVATAR_URL_MAX_LENGTH).optional()
  }), // Note: .min(1) is not needed here because groupId is already required!

  // ==========================================
  // 6. Attachment Schema
  // ==========================================
  attachmentSchema: Joi.object({
    url: Joi.string().uri().max(APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH).optional(),
    fileName: Joi.string().max(255).custom((value) => SanitizeData.escapeHtml(value)).optional(),
    mimeType: Joi.string().max(100).optional(),
    size: Joi.number().positive().optional()
  }) // 🔥 FIXED: Removed .min(1)
};

module.exports = uploadValidation;