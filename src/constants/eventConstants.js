/**
 * Centralized dictionary for all Application Events.
 * Acts as the single source of truth for the EventBus to prevent magic strings and typos.
 */
const EVENT_CONSTANTS = Object.freeze({
  // ==========================================
  // Auth & User Events
  // ==========================================
  AUTH: {
    REGISTERED: "auth:registered",
    PASSWORD_RESET_REQUESTED: "auth:password_reset_requested",
    LOGGED_IN: "auth:logged_in",
    LOGGED_OUT: "auth:logged_out",
    PROFILE_UPDATED: "auth:profile_updated",
  },

  // ==========================================
  // Chat & Message Events
  // ==========================================
  MESSAGE: {
    NEW: "message:new",
    DELIVERED: "message:delivered",
    READ: "message:read",
    DELETED: "message:deleted",
  },

  // ==========================================
  // Group Events
  // ==========================================
  GROUP: {
    CREATED: "group:created",
    MEMBER_ADDED: "group:member_added",
    MEMBER_REMOVED: "group:member_removed",
    ICON_UPDATED: "group:icon_updated",
  },

  // ==========================================
  // Notification Events
  // ==========================================
  NOTIFICATION: {
    CREATE: "notification:create",
    READ: "notification:read",
    CLEARED: "notification:cleared",
  },

  // ==========================================
  // Internal System/Socket Events
  // ==========================================
  SYSTEM: {
    ERROR: "system:error",
  }
});

module.exports = EVENT_CONSTANTS;