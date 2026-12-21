const Joi = require("joi");
const { APP_CONSTANTS, ROLES } = require("../constants"); // Adjust path if needed
const SanitizeData = require("../utils/sanitizeData");

const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/).message("Invalid ID format");

const groupValidation = {
  createGroupSchema: Joi.object({
    name: Joi.string()
      .min(APP_CONSTANTS.GROUP.MIN_NAME_LENGTH)
      .max(APP_CONSTANTS.GROUP.MAX_NAME_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .required(),
    description: Joi.string()
      .max(APP_CONSTANTS.GROUP.MAX_DESCRIPTION_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .optional()
      .allow(""),
    members: Joi.array().items(objectId).min(1).required().messages({
      "array.min": "A group must have at least one additional member",
    }),
    isPublic: Joi.boolean().default(false),
    
    // 🔥 NEW: Allowed group settings during creation (Teacher's Strategy)
    allowMemberAdd: Joi.boolean().optional(),
    allowMemberInvite: Joi.boolean().optional(),
    allowMemberEditInfo: Joi.boolean().optional(),
    allowMemberSendMessages: Joi.boolean().optional(),
  }),

  // 🔥 UPDATED: Now strictly handles ONLY metadata updates
  updateGroupSchema: Joi.object({
    name: Joi.string()
      .min(APP_CONSTANTS.GROUP.MIN_NAME_LENGTH)
      .max(APP_CONSTANTS.GROUP.MAX_NAME_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .optional(),
    description: Joi.string()
      .max(APP_CONSTANTS.GROUP.MAX_DESCRIPTION_LENGTH)
      .custom((value) => SanitizeData.escapeHtml(value))
      .optional()
      .allow(""),
    isPublic: Joi.boolean().optional(),
  }).min(1), // Prevents empty update requests

  // ==========================================
  // 🔥 NEW: Dedicated Settings Schema (Teacher's Fix)
  // ==========================================
  updateGroupSettingsSchema: Joi.object({
    allowMemberAdd: Joi.boolean().optional(),
    allowMemberInvite: Joi.boolean().optional(),
    allowMemberEditInfo: Joi.boolean().optional(),
    allowMemberSendMessages: Joi.boolean().optional(),
    requireApprovalOnInvite: Joi.boolean().optional(),
  }).min(1),

  memberActionSchema: Joi.object({
    userId: objectId.required(),
  }),

  // ==========================================
  // 🔥 NEW: Added from Strategy Requirements
  // ==========================================
  
  // Validates promoting or demoting members
  updateRoleSchema: Joi.object({
    userId: objectId.required(),
    role: Joi.string().valid(ROLES.GROUP.MEMBER, ROLES.GROUP.ADMIN).required(),
  }),

  // ==========================================
  // 🔥 NEW: Added the Get Group By ID validation
  // ==========================================
  getGroupByIdSchema: Joi.object({
    groupId: objectId.required(),
  }),

  // ==========================================
  // 🔥 NEW: Advanced Security & Edge-Case Schemas
  // ==========================================
  
  // Validates both groupId and userId in URL parameters (for kick, promote, approve, etc.)
  groupAndUserParamSchema: Joi.object({
    groupId: objectId.required(),
    userId: objectId.required(),
  }),

  // Validates the array of userIds to prevent DoS attacks via payload bloat (max 50)
  addMembersBodySchema: Joi.object({
    userIds: Joi.array().items(objectId).min(1).max(APP_CONSTANTS.GROUP.MAX_BULK_ADD).required().messages({
      "array.max": "You can only add up to 50 members at once to prevent server overload."
    }),
  }),

  // Sanitizes the search query to prevent NoSQL injection and limit length
  searchQuerySchema: Joi.object({
    q: Joi.string().trim().max(APP_CONSTANTS.GROUP.MAX_SEARCH_LENGTH).allow("").optional(),
    page: Joi.number().min(1).optional(),
    // 🔥 FIX: Swapped to the correct root-level MAX_LIMIT constant
    limit: Joi.number().min(1).max(APP_CONSTANTS.MAX_LIMIT).optional(),
  }),

  // Validates transferring ownership body
  transferOwnershipBodySchema: Joi.object({
    newOwnerId: objectId.required(),
  }),

  // Validates the invite code parameter (16 char hex string)
  inviteCodeParamSchema: Joi.object({
    inviteCode: Joi.string().hex().length(APP_CONSTANTS.GROUP.INVITE_CODE_LENGTH).required(),
  }),

  // Optional constraints when generating/resetting an invite link
  generateInviteBodySchema: Joi.object({
    expiresInHours: Joi.number().integer().min(1).max(720).allow(null).optional(),
    maxUses: Joi.number().integer().min(1).max(1000).allow(null).optional(),
  }).optional(),

  // E2EE Group Room Keys (Phase 4 — NO escapeHtml on Base64 encryptedKey/iv)
  saveGroupKeysSchema: Joi.object({
    keyVersion: Joi.number().integer().min(1).max(10000).required(),
    keys: Joi.array()
      .items(
        Joi.object({
          userId: objectId.required(),
          encryptedKey: Joi.string()
            .pattern(/^[A-Za-z0-9+/]+={0,2}$/)
            .min(16)
            .max(4096)
            .required(),
          iv: Joi.string()
            .pattern(/^[A-Za-z0-9+/]+={0,2}$/)
            .min(12)
            .max(128)
            .required(),
        })
      )
      .min(1)
      .max(APP_CONSTANTS.GROUP.MAX_MEMBERS)
      .required(),
  }),
};

module.exports = groupValidation;