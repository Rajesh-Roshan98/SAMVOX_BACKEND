const SanitizeData = require("../utils/sanitizeData");
const { APP_CONSTANTS } = require("../constants");

/**
 * User Module Data Transfer Objects (DTOs)
 * Sanitizes and normalizes incoming client requests before hitting Service/Repository layers.
 */
const UserDTO = {
  
  toAdminUpdateUser: (body = {}) => {
    const data = {};

    // Admins can update sensitive fields that normal users cannot
    if (body.role !== undefined) data.role = body.role;
    if (body.isEmailVerified !== undefined) data.isEmailVerified = body.isEmailVerified;
    if (body.status !== undefined) data.status = body.status;

    return data;
  },
  
  /**
   * 🔥 Teacher's Strategy: userSearchDto
   * Cleans search query string (prevents MongoDB Regex injection) & normalizes pagination parameters.
   */
  userSearchDto: (queryData = {}) => {
    const rawQuery = queryData.query || "";
    const cleanQuery = SanitizeData ? SanitizeData.escapeRegExp(rawQuery.trim()) : rawQuery.trim();

    return {
      query: cleanQuery,
      page: Math.max(parseInt(queryData.page, 10) || APP_CONSTANTS.DEFAULT_PAGE, 1),
      limit: Math.min(
        Math.max(parseInt(queryData.limit, 10) || APP_CONSTANTS.USER.DIRECTORY_PAGE_LIMIT, 1),
        APP_CONSTANTS.USER.DIRECTORY_MAX_LIMIT
      )
    };
  },

  /**
   * 🔥 Teacher's Strategy: userResponseDto
   * Normalizes incoming user parameter lookups (e.g., GET /users/:userId, POST /users/:userId/block)
   */
  userResponseDto: (paramsData = {}) => {
    return {
      userId: paramsData.id || paramsData.userId || null
    };
  },

  /**
   * 🔥 Teacher's Strategy: userProfileDto
   * Sanitizes profile input data (bio, name, URLs) before update requests.
   */
  userProfileDto: (bodyData = {}) => {
    const rawName = bodyData.name || "";
    const rawBio = bodyData.bio || "";

    const cleanName = SanitizeData ? SanitizeData.escapeHtml(rawName.trim()) : rawName.trim();
    const cleanBio = SanitizeData ? SanitizeData.escapeHtml(rawBio.trim()) : rawBio.trim();

    const sanitizedObj = {
      name: cleanName || undefined,
      bio: cleanBio || undefined,
      avatar: bodyData.avatar ? bodyData.avatar.trim() : undefined,
      coverImage: bodyData.coverImage ? bodyData.coverImage.trim() : undefined
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * 🔥 Teacher's Strategy: userPresenceDto
   * Sanitizes presence status updates and custom status messages.
   */
  userPresenceDto: (bodyData = {}) => {
    const sanitizedObj = {
      presenceStatus: bodyData.presenceStatus || undefined,
      isOnline: bodyData.isOnline !== undefined ? bodyData.isOnline : undefined,
      status: bodyData.status || undefined,
      lastSeen: bodyData.lastSeen !== undefined ? bodyData.lastSeen : undefined
    };

    // 🔥 FIX: Only update statusMessage if it is explicitly provided in the payload
    if (bodyData.statusMessage !== undefined) {
      const rawMessage = bodyData.statusMessage || "";
      sanitizedObj.statusMessage = SanitizeData ? SanitizeData.escapeHtml(rawMessage.trim()) : rawMessage.trim();
    }

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * 🚀 Future-Proofing: Relationship Action DTO
   * Sanitizes target user ID and current user ID for relationship operations (Block/Mute).
   */
  userRelationshipDto: (currentUserId, targetUserId) => {
    return {
      currentUserId: currentUserId ? currentUserId.toString() : null,
      targetUserId: targetUserId ? targetUserId.toString() : null
    };
  },

  /**
   * 🚀 Future-Proofing: General Pagination DTO
   * Reusable sanitizer for Recent Contacts, Mutual Groups, and Suggestions routes.
   */
  paginationDto: (queryData = {}) => {
    return {
      page: Math.max(parseInt(queryData.page, 10) || APP_CONSTANTS.DEFAULT_PAGE, 1),
      limit: Math.min(
        Math.max(parseInt(queryData.limit, 10) || APP_CONSTANTS.USER.DIRECTORY_PAGE_LIMIT, 1),
        APP_CONSTANTS.USER.DIRECTORY_MAX_LIMIT
      )
    };
  }
};

module.exports = UserDTO;