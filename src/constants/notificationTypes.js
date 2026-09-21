/**
 * Triggers for in-app or push notifications
 */
const NOTIFICATION_TYPES = Object.freeze({
  // ========================
  // AUTH MODULE NOTIFICATIONS
  // ========================
  PASSWORD_CHANGED: "password_changed",                       // "Your password was changed successfully"
  ACCOUNT_LOCKED: "account_locked",                           // "Your account was temporarily locked due to multiple failed login attempts"
  ACCOUNT_RESTORED: "account_restored",                       // "Your account deletion request was cancelled and your account is restored"
  ACCOUNT_DELETION_SCHEDULED: "account_delete_pending",       // "Your account is scheduled for deletion"
  SUSPICIOUS_LOGIN_DETECTED: "suspicious_login_detected",     // "Unusual login attempt blocked from [Location/IP]"
  EMAIL_CHANGED: "email_changed",                             // "Your primary email address was updated"
  TWO_FACTOR_TOGGLED: "2fa_toggled",                          // "Two-Factor Authentication was enabled/disabled"
  // 🔥 Account-level security events (e.g., "New login from Windows PC in Mumbai", password changes)
  SECURITY_ALERT: "security_alert",                           // Account-level security alerts (e.g., password resets)


  // ========================
  // SESSION MODULE NOTIFICATIONS
  // ========================
  NEW_DEVICE_LOGIN: "new_device_login",                       // "New login detected on Chrome on Windows"
  SESSION_LOGIN: "session_login",                             // Standard session authorization alert
  ALL_SESSIONS_REVOKED: "all_sessions_revoked",               // "You were logged out from all other active devices"
  ACTIVE_SESSION_REVOKED: "session_revoked",                  // "A remote session was terminated from another device"
  TRUSTED_DEVICE_ADDED: "trusted_device_added",               // "A new device was added to your trusted list"
  
  // ========================
  // CHAT & MESSAGE MODULE NOTIFICATIONS
  // ========================
  NEW_MESSAGE: "new_message",                                 // Direct 1-on-1 new message received
  GROUP_MESSAGE: "group_message",                             // New incoming group chat message
  USER_MENTIONED: "user_mentioned",                           // Mention in chat (e.g., @username)
  REPLY: "message_reply",                                     // Direct reply to a user's previous message
  CHAT_CREATED: "chat_created",                               // "User [X] started a new chat with you"

  // ========================
  // NEW: GROUP MODULE NOTIFICATIONS
  // ========================
  GROUP_INVITE: "group_invite",                               // "You received an invitation to join [Group]"
  GROUP_JOIN_REQUEST: "group_join_request",                   // "User [X] requested to join [Group]"
  GROUP_REQUEST_APPROVED: "group_request_approved",           // "Your request to join [Group] was approved"
  GROUP_REQUEST_REJECTED: "group_request_rejected",           // 🔥 NEW: "Your request to join [Group] was denied"
  GROUP_ROLE_UPDATED: "group_role_updated",                   // "You are now an Admin of [Group]"
  GROUP_OWNERSHIP_TRANSFERRED: "group_ownership_transferred", // 🔥 NEW: "You are now the Owner of [Group]"
  ADDED_TO_GROUP: "added_to_group",                           // "You were added to [Group] by [User]"
  REMOVED_FROM_GROUP: "removed_from_group",                   // "You were removed from [Group]"

  // ========================
  // USER & RELATIONSHIP NOTIFICATIONS
  // ========================
  USER_BLOCKED: "user_blocked",                               // Internal trust & safety event
  USER_REPORTED: "user_reported",                             // Internal moderation event
  ACCOUNT_UPDATE: "account_update",                           // General profile/account data change notification

  // ========================
  // SETTINGS & DATA NOTIFICATIONS
  // ========================
  SETTINGS_UPDATED: "settings_updated",                       // "Your account preferences were updated"
  PRIVACY_SETTINGS_CHANGED: "privacy_updated",                // "Privacy settings modified (e.g., Read Receipts / Last Seen)"
  DATA_EXPORT_READY: "data_export_ready",                     // "Your requested account data archive is ready for download"
  DATA_EXPORT_FAILED: "data_export_failed",                   // "Data export generation encountered an error"

  // ========================
  // SYSTEM & ANNOUNCEMENT NOTIFICATIONS
  // ========================
  SYSTEM_ANNOUNCEMENT: "system_announcement",                 // Global system announcements broadcasted to users
  SYSTEM_ALERT: "system_alert",                               // Technical warnings (e.g., scheduled downtime, server maintenance)

  // ========================
  // FUTURE CALLING NOTIFICATIONS (Phase 3 WebRTC)
  // ========================
  MISSED_CALL: "missed_call",                                 // Generic missed call
  MISSED_VOICE_CALL: "missed_voice_call",                     // Missed audio call
  MISSED_VIDEO_CALL: "missed_video_call",                     // Missed video call
});

module.exports = NOTIFICATION_TYPES;