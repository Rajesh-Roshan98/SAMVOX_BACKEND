/**
 * Internal Application Error Codes
 * Useful for frontend clients to map specific UI translations or behaviors.
 */
const ERROR_CODES = Object.freeze({
  // Auth Errors
  AUTH_001: "TOKEN_EXPIRED",
  AUTH_002: "TOKEN_INVALID",
  AUTH_003: "SESSION_REVOKED",
  AUTH_004: "ACCOUNT_LOCKED",
  
  // User Errors
  USER_001: "USER_NOT_FOUND",
  USER_002: "EMAIL_ALREADY_EXISTS",
  
  // Chat/Group Errors
  CHAT_001: "CHAT_NOT_FOUND",
  CHAT_002: "NOT_A_MEMBER",
  CHAT_003: "MESSAGE_NOT_FOUND",
  
  // File Errors
  FILE_001: "FILE_TOO_LARGE",
  FILE_002: "UNSUPPORTED_FILE_TYPE",
});

module.exports = ERROR_CODES;