/**
 * Triggers for in-app or push notifications
 */
const NOTIFICATION_TYPES = Object.freeze({
  // ========================
  // AUTH MODULE NOTIFICATIONS
  // ========================
  PASSWORD_CHANGED: "password_changed",                   // "Your password was changed successfully"
  ACCOUNT_LOCKED: "account_locked",                       // "Your account was temporarily locked due to multiple failed login attempts"
  ACCOUNT_RESTORED: "account_restored",                   // "Your account deletion request was cancelled and your account is restored"
  SUSPICIOUS_LOGIN_DETECTED: "suspicious_login_detected", // "Unusual login attempt blocked from [Location/IP]"
  EMAIL_CHANGED: "email_changed",                         // "Your primary email address was updated"

  // ========================
  // SESSION MODULE NOTIFICATIONS
  // ========================
  ALL_SESSIONS_REVOKED: "all_sessions_revoked",           // "You were logged out from all other active devices"
  TRUSTED_DEVICE_ADDED: "trusted_device_added",           // "A new device was added to your trusted list"
  
  NEW_MESSAGE: "new_message",
  GROUP_INVITE: "group_invite",
  USER_MENTIONED: "user_mentioned", // e.g., @username
  MISSED_CALL: "missed_call",
  // 🔥 Service-level technical warnings (e.g., scheduled downtime, server maintenance)
  SYSTEM_ALERT: "system_alert",

  // ========================
  // CHAT MODULE NOTIFICATIONS
  // ========================
  CHAT_CREATED: "chat_created", // "User [X] started a new chat with you"
  // 🔥 Account-level security events (e.g., "New login from Windows PC in Mumbai", password changes)
  SECURITY_ALERT: "security_alert",   
  MISSED_VOICE_CALL: "missed_voice_call", // Future WebRTC calling phase
  MISSED_VIDEO_CALL: "missed_video_call", // Future WebRTC calling phase
  // 🔥 Non-urgent product news & release notes (e.g., "Welcome to the new SAMVOX update!")
  SYSTEM_ANNOUNCEMENT: "system_announcement",
  // ========================
  // NEW: GROUP MODULE NOTIFICATIONS
  // ========================
  GROUP_JOIN_REQUEST: "group_join_request",         // "User [X] requested to join [Group]"
  GROUP_REQUEST_APPROVED: "group_request_approved", // "Your request to join [Group] was approved"
  GROUP_REQUEST_REJECTED: "group_request_rejected", // 🔥 NEW: "Your request to join [Group] was denied"
  GROUP_ROLE_UPDATED: "group_role_updated",         // "You are now an Admin of [Group]"
  GROUP_OWNERSHIP_TRANSFERRED: "group_ownership_transferred", // 🔥 NEW: "You are now the Owner of [Group]"
  ADDED_TO_GROUP: "added_to_group",                 // "You were added to [Group] by [User]"
  REMOVED_FROM_GROUP: "removed_from_group",         // "You were removed from [Group]"

  USER_BLOCKED: "user_blocked",
  USER_REPORTED: "user_reported",

  SETTINGS_UPDATED: "settings_updated",           // "Your account preferences were updated"
  PRIVACY_SETTINGS_CHANGED: "privacy_updated",    // "Privacy settings modified (e.g., Read Receipts / Last Seen)"
  TWO_FACTOR_TOGGLED: "2fa_toggled",              // "Two-Factor Authentication was enabled/disabled"
  NEW_DEVICE_LOGIN: "new_device_login",           // "New login detected on Chrome on Windows"
  ACTIVE_SESSION_REVOKED: "session_revoked",      // "A remote session was terminated from another device"
  DATA_EXPORT_READY: "data_export_ready",         // "Your requested account data archive is ready for download"
  DATA_EXPORT_FAILED: "data_export_failed",       // "Data export generation encountered an error"
  ACCOUNT_DELETION_SCHEDULED: "account_delete_pending", // "Your account is scheduled for deletion"
});

module.exports = NOTIFICATION_TYPES;