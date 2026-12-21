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
  SYS_006: "TEMPLATE_NOT_FOUND",    // Triggered when an email template file is missing or failed to import
  SYS_007: "EMAIL_DELIVERY_FAILED", // Triggered when SMTP/NodeMailer fails to dispatch the email
  SYS_008: "INVALID_PAYLOAD",       // Missing required parameters in service layer
  SYS_009: "TEMPLATE_CONTENT_MISSING",
  SYS_010: "FEATURE_DISABLED",

  // ==========================================
  // Auth Module Errors (Expanded)
  // ==========================================
  AUTH_001: "TOKEN_EXPIRED",
  AUTH_002: "TOKEN_INVALID",
  AUTH_003: "SESSION_REVOKED",
  AUTH_004: "ACCOUNT_LOCKED",                  // Triggered when failed login attempts exceed max limit
  AUTH_005: "PASSWORD_REQUIRED_FOR_DELETION",
  AUTH_006: "INVALID_PASSWORD_CONFIRMATION",
  AUTH_007: "INVALID_CREDENTIALS",            // Generic email/password mismatch (prevents enumeration)
  AUTH_008: "EMAIL_NOT_VERIFIED",              // Triggered when user tries to login before OTP verification
  AUTH_009: "OTP_INVALID",                    // OTP mismatch
  AUTH_010: "OTP_EXPIRED",                    // OTP TTL limit exceeded
  AUTH_011: "OTP_MAX_ATTEMPTS_EXCEEDED",      // Invalidate OTP after 3 failed tries
  AUTH_012: "OTP_RESEND_COOLDOWN",            // User requested resend too quickly
  AUTH_013: "REFRESH_TOKEN_INVALID",          // Missing, expired, or tampered refresh token
  AUTH_014: "REFRESH_TOKEN_REUSED",           // Token reuse detected (potential theft -> purge family)
  AUTH_015: "UNAUTHORIZED_ACCESS",            // Protected route hit without Bearer token
  AUTH_016: "FORBIDDEN_ACTION",               // Role check failed
  
  // Phase 2/3 Future Auth Additions
  AUTH_017: "TWO_FACTOR_REQUIRED",            // Login requires 2FA OTP verification
  AUTH_018: "INVALID_TWO_FACTOR_CODE",        // 2FA authenticator code failed
  AUTH_019: "OAUTH_AUTHENTICATION_FAILED",     // Google/GitHub OAuth handshake failed
  AUTH_020: "MAGIC_LINK_EXPIRED",             // Passwordless link TTL expired
  AUTH_021: "EMAIL_ALREADY_VERIFIED",         // Attempting to verify an already verified account
  AUTH_022: "INVALID_OLD_PASSWORD",           // Password change: Current password mismatch
  AUTH_023: "SAME_PASSWORD_ERROR",            // Password change: New password equals old password
  AUTH_024: "ACCOUNT_DISABLED",               // Account is deactivated/disabled
  AUTH_025: "ACCOUNT_DELETION_PENDING",       // Account is currently in the 30-day deletion grace period
  
  // ==========================================
  // Session Module Errors (Device Management)
  // ==========================================
  SESSION_001: "SESSION_NOT_FOUND",           // Target session ID does not exist in DB
  SESSION_002: "SESSION_ACCESS_DENIED",       // Attempting to revoke a session belonging to another user
  SESSION_003: "CURRENT_SESSION_REVOKE_ERROR",// Attempting to revoke current device via 'revoke-others' endpoint
  SESSION_004: "MAX_SESSIONS_REACHED",        // User exceeded MAX_ACTIVE_SESSIONS_PER_USER limit
  SESSION_005: "DEVICE_NOT_TRUSTED",          // Action requires a registered trusted device
  SESSION_006: "SUSPICIOUS_LOGIN_DETECTED",   // Flagged for unusual IP / country jump
  
  // User Errors
  USER_001: "USER_NOT_FOUND",
  USER_002: "EMAIL_ALREADY_EXISTS",
  USER_003: "CANNOT_BLOCK_SELF",        // 🔥 Strategy Rule: Cannot block yourself
  USER_004: "CANNOT_MUTE_SELF",         // 🔥 Strategy Rule: Cannot mute yourself
  USER_005: "USER_ALREADY_BLOCKED",     // 🔥 Strategy Rule: Cannot block same user twice
  USER_006: "USER_NOT_BLOCKED",         // 🔥 Strategy Rule: Cannot unblock user not blocked
  USER_007: "USER_ALREADY_MUTED",       // 🔥 Service Rule: Double mute check
  USER_008: "USER_NOT_MUTED",           // 🔥 Service Rule: Unmute non-muted user check
  USER_009: "USER_BLOCKED_YOU",         // 🔥 Future: Action restricted because target blocked you
  USER_010: "INVALID_PRESENCE_STATUS",  // 🔥 Validation: Presence enum fail
  USER_011: "CONTACT_NOT_FOUND",        // 🔥 Recent contacts manipulation
  USER_012: "STATUS_MESSAGE_TOO_LONG",  // 🔥 Custom status message length validation
  USER_013: "PRIVACY_RESTRICTED",       // 🔥 Future: Profile/Presence hidden by target user privacy settings

  // 🔥 NEW: Profile Errors
  PROFILE_001: "PROFILE_NOT_FOUND",
  PROFILE_002: "USERNAME_ALREADY_TAKEN",
  PROFILE_003: "INVALID_PROFILE_DATA",
  PROFILE_004: "NO_AVATAR_TO_DELETE", // 🔥 NEW

  SETTINGS_001: "SETTINGS_NOT_FOUND",            // Teacher Spec: Settings document missing
  SETTINGS_002: "INVALID_SETTINGS",              // Teacher Spec: Payload validation failed for subsection
  SETTINGS_003: "UNAUTHORIZED_SETTINGS_UPDATE",  // Teacher Spec: Trying to modify restricted security settings
  
  // 🔥 FUTURE-PROOF SETTINGS ERRORS
  SETTINGS_004: "SETTINGS_RESET_FAILED",         // Resetting to default parameters failed
  SETTINGS_005: "DATA_EXPORT_RATE_LIMITED",       // User requested data export too frequently
  SETTINGS_006: "INVALID_THEME_SELECTION",        // Invalid theme value provided
  SETTINGS_007: "INVALID_PRIVACY_OPTION",        // Invalid privacy visibility level selected
  SETTINGS_008: "DATA_EXPORT_IN_PROGRESS",        // Export job is already running for user
  SETTINGS_009: "CLEAR_CACHE_FAILED",            // Failed to purge local/Redis client cache
  SETTINGS_010: "SETTINGS_FEATURE_DISABLED",      // Admin feature flag disabled this setting section
  
  // ==========================================
  // 🔥 Message Module Specific Error Codes
  // ==========================================
  
  // General & Phase 1
  MESSAGE_001: "MESSAGE_NOT_FOUND",          // The message or chat target does not exist in DB
  MESSAGE_002: "UNAUTHORIZED_CHAT_ACCESS",   // "Sneaky Sender" / User not in group participants
  MESSAGE_003: "UNAUTHORIZED_MODIFICATION",  // User trying to edit/delete a message they don't own
  MESSAGE_004: "MESSAGE_ALREADY_DELETED",    // Cannot edit or react to a soft-deleted message
  MESSAGE_005: "EDIT_WINDOW_EXPIRED",        // Enterprise feature: Can only edit within a time limit (e.g., 15 mins)
  
  // Phase 2: Reactions, Pins & Search
  MESSAGE_006: "INVALID_REACTION",           // Attempted to react with an unsupported emoji or payload
  MESSAGE_007: "PIN_LIMIT_REACHED",          // Group chat has reached its maximum allowed pinned messages
  MESSAGE_008: "ALREADY_PINNED",             // Trying to pin a message that is already pinned
  MESSAGE_009: "INVALID_SEARCH_QUERY",       // Search query is empty or contains forbidden characters
  
  // Phase 3: Expiration & Advanced
  MESSAGE_010: "MESSAGE_EXPIRED",            // (410 GONE) Disappearing message TTL expired

  // ==========================================
  // 🔥 Notification Module Errors
  // ==========================================
  NTF_001: "NOTIFICATION_NOT_FOUND",            // Notification ID does not exist in DB
  NTF_002: "NOTIFICATION_ALREADY_READ",          // Attempting to mark an already read notification
  NTF_003: "UNAUTHORIZED_NOTIFICATION_ACCESS",   // IDOR protection: User attempting to access another user's notification
  NTF_004: "NOTIFICATION_DELETED",               // Target notification has already been soft-deleted
  NTF_005: "INVALID_NOTIFICATION_TYPE",          // Payload failed notification type validation
  NTF_006: "NO_NOTIFICATIONS_SELECTED",          // Empty array passed to batch mark-read or batch delete
  NTF_007: "NOTIFICATION_RECIPIENT_REQUIRED",    // System/Internal error: Recipient ID missing on creation
  
  // Chat/Group Errors
  CHAT_001: "CHAT_NOT_FOUND",
  CHAT_002: "NOT_A_MEMBER",
  CHAT_003: "CHAT_EXISTS", 
  CHAT_004: "SELF_CHAT_NOT_ALLOWED", 
  CHAT_005: "CHAT_ACCESS_DENIED", 
  CHAT_006: "CHAT_BLOCKED", // Future-proofing: For when a user blocks another user
  CHAT_007: "CHAT_PIN_LIMIT_REACHED", // User tried to pin more than the MAX_PINNED_CHATS
  CHAT_008: "CHAT_LOCKED",            // Required because we added `isLocked` to the Chat model

  // Group Errors
  GROUP_001: "GROUP_NOT_FOUND",
  GROUP_002: "GROUP_FULL",
  GROUP_003: "ALREADY_MEMBER",
  GROUP_004: "NOT_A_MEMBER",
  GROUP_005: "JOIN_REQUEST_PENDING",
  GROUP_006: "JOIN_REQUEST_NOT_FOUND",
  GROUP_007: "INVITE_INVALID",
  GROUP_008: "INVITE_EXPIRED",
  GROUP_009: "INSUFFICIENT_GROUP_PERMISSIONS",
  GROUP_010: "CANNOT_REMOVE_CREATOR",
  GROUP_011: "CANNOT_LEAVE_AS_CREATOR",
  GROUP_012: "USER_ALREADY_ADMIN",
  GROUP_013: "USER_NOT_ADMIN",
  // 🔥 Added from Strategy edge cases:
  GROUP_014: "CANNOT_DEMOTE_CREATOR", // Explicitly required by your Security rules
  GROUP_015: "GROUP_ARCHIVED",        // Required for your isArchived boolean state
  GROUP_016: "JOIN_NOT_ALLOWED",      // Required for your allowMemberAdd/isPublic settings
  GROUP_017: "INVITE_REVOKED",
  GROUP_018: "INVITE_EXHAUSTED",
  GROUP_019: "USER_BLOCKED_OR_SUSPENDED",
  
  // File Errors
  FILE_001: "FILE_TOO_LARGE",
  FILE_002: "UNSUPPORTED_FILE_TYPE",
  FILE_003: "FILE_MISSING",       // 🔥 Added: When the request has no file
  FILE_004: "UPLOAD_FAILED",      // 🔥 Added: When Cloudinary rejects the upload
  FILE_005: "TOO_MANY_FILES",         // 🔥 NEW
  FILE_006: "FILE_DELETION_FAILED",   // 🔥 NEW

  // Contact Us Module Errors
  CONTACT_001: "CONTACT_COOLDOWN_ACTIVE",
  CONTACT_002: "CONTACT_DUPLICATE_SUBMISSION",
});

module.exports = ERROR_CODES;