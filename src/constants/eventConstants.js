/**
 * Centralized dictionary for all Application Events.
 * Acts as the single source of truth for the EventBus to prevent magic strings and typos.
 */
const EVENT_CONSTANTS = Object.freeze({
  // ==========================================
  // Auth & User Events
  // ==========================================
  AUTH: {
    REGISTERED: "internal:auth:registered",
    PASSWORD_RESET_REQUESTED: "internal:auth:password_reset_requested",
    LOGGED_IN: "internal:auth:logged_in",
    LOGGED_OUT: "internal:auth:logged_out",
    PROFILE_UPDATED: "internal:auth:profile_updated",
  },

  USER: {
    BLOCKED: "internal:user:blocked",
    UNBLOCKED: "internal:user:unblocked",
    MUTED: "internal:user:muted",
    UNMUTED: "internal:user:unmuted",
    ONLINE: "internal:user:online",
    OFFLINE: "internal:user:offline",
    PROFILE_UPDATED: "internal:user:profile_updated",   // Sync avatar/name across microservices
    PRIVACY_UPDATED: "internal:user:privacy_updated",   // Triggered when toggling Last Seen/Read Receipts
    SESSION_TERMINATED: "internal:user:session_terminated", // Triggered on remote "Logout all devices"
    REPORTED: "internal:user:reported",                  // Future trust & safety/moderation system
    DELETED: "internal:user:deleted"
  },

  SETTINGS: {
    UPDATED: "internal:settings:updated",
    RESET: "internal:settings:reset",
    PRIVACY_UPDATED: "internal:settings:privacy_updated",
    NOTIFICATION_UPDATED: "internal:settings:notification_updated",
    APPEARANCE_UPDATED: "internal:settings:appearance_updated",
    SECURITY_UPDATED: "internal:settings:security_updated",
    // Future Production & BullMQ Background Worker Events
    DATA_EXPORT_REQUESTED: "internal:settings:data_export_requested",
    DATA_EXPORT_COMPLETED: "internal:settings:data_export_completed",
    DATA_EXPORT_FAILED: "internal:settings:data_export_failed",
    TWO_FACTOR_TOGGLED: "internal:settings:2fa_toggled",
  },

  // ==========================================
  // Chat & Message Events
  // ==========================================
  MESSAGE: {
    NEW: "internal:message:new",
    DELIVERED: "internal:message:delivered",
    READ: "internal:message:read",
    DELETED: "internal:message:deleted",
    EDITED: "internal:message:edited",
    REACTION: "internal:message:reaction",
    MENTION: "internal:message:mention",
    SEEN: "internal:message:seen",
    REACTION_REMOVED: "internal:message:reaction_removed",
    STARRED: "internal:message:starred",
  },

  // ==========================================
  // Chat Container Events (Event Bus)
  // ==========================================
  CHAT: {
    CREATED: "internal:chat:created",
    UPDATED: "internal:chat:updated",
    DELETED: "internal:chat:deleted",
    ARCHIVED: "internal:chat:archived",
    MUTED: "internal:chat:muted",
    PINNED: "internal:chat:pinned",
    RESTORED: "internal:chat:restored",
  },

  // ==========================================
  // Group Events
  // ==========================================
  GROUP: {
    CREATED: "internal:group:created",
    MEMBER_ADDED: "internal:group:member_added",
    MEMBER_REMOVED: "internal:group:member_removed",
    ICON_UPDATED: "internal:group:icon_updated",
    MEMBER_LEFT: "internal:group:member_left",
    UPDATED: "internal:group:updated",
    DELETED: "internal:group:deleted",
    OWNER_TRANSFERRED: "internal:group:owner_transferred",
    ADMIN_PROMOTED: "internal:group:admin_promoted",
    ADMIN_DEMOTED: "internal:group:admin_demoted",
    // 🔥 NEW: Join Requests & Invites (Required for your EventBus to trigger notifications)
    JOIN_REQUEST_RECEIVED: "internal:group:join_request_received",
    JOIN_REQUEST_APPROVED: "internal:group:join_request_approved",
    JOIN_REQUEST_REJECTED: "internal:group:join_request_rejected",
    INVITE_SENT: "internal:group:invite_sent",
    INVITE_ACCEPTED: "internal:group:invite_accepted",
    INVITE_REJECTED: "internal:group:invite_rejected",
  },

  // ==========================================
  // Notification Events
  // ==========================================
  NOTIFICATION: {
    CREATE: "internal:notification:create",
    READ: "internal:notification:read",
    CLEARED: "internal:notification:cleared",
  },

  // ==========================================
  // Internal System/Socket Events
  // ==========================================
  SYSTEM: {
    ERROR: "internal:system:error",
  }
});

module.exports = EVENT_CONSTANTS;