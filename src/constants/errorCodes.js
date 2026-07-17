/**
 * Internal Application Error Codes
 * Useful for frontend clients to map specific UI translations or behaviors.
 */
const ERROR_CODES = Object.freeze({
  // 🔥 NEW: System Errors
  SYS_000: "INTERNAL_SERVER_ERROR", // 🔥 NEW: The absolute fallback if something breaks
  SYS_001: "MAINTENANCE_MODE_ACTIVE",
  SYS_002: "RATE_LIMIT_EXCEEDED", // 🔥 NEW
  SYS_003: "INVALID_ID_FORMAT",     // 🔥 NEW: Mongoose CastError
  SYS_004: "DUPLICATE_RESOURCE",    // 🔥 NEW: Mongoose 11000 Duplicate Key
  SYS_005: "DATABASE_VALIDATION_ERROR", // 🔥 NEW: Mongoose Model Validation Failure

  // Auth Errors
  AUTH_001: "TOKEN_EXPIRED",
  AUTH_002: "TOKEN_INVALID",
  AUTH_003: "SESSION_REVOKED",
  AUTH_004: "ACCOUNT_LOCKED",
  
  // User Errors
  USER_001: "USER_NOT_FOUND",
  USER_002: "EMAIL_ALREADY_EXISTS",

  // 🔥 NEW: Profile Errors
  PROFILE_001: "PROFILE_NOT_FOUND",
  PROFILE_002: "USERNAME_ALREADY_TAKEN",
  PROFILE_003: "INVALID_PROFILE_DATA",
  PROFILE_004: "NO_AVATAR_TO_DELETE", // 🔥 NEW
  
  // Chat/Group Errors
  CHAT_001: "CHAT_NOT_FOUND",
  CHAT_002: "NOT_A_MEMBER",
  CHAT_003: "MESSAGE_NOT_FOUND",
  
  // File Errors
  FILE_001: "FILE_TOO_LARGE",
  FILE_002: "UNSUPPORTED_FILE_TYPE",
  FILE_003: "FILE_MISSING",       // 🔥 Added: When the request has no file
  FILE_004: "UPLOAD_FAILED",      // 🔥 Added: When Cloudinary rejects the upload
  FILE_005: "TOO_MANY_FILES",         // 🔥 NEW
  FILE_006: "FILE_DELETION_FAILED",   // 🔥 NEW
});

module.exports = ERROR_CODES;