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
    EMAIL_VERIFIED: "internal:auth:email_verified",
    OTP_SENT: "internal:auth:otp_sent",
    OTP_GENERATED: "internal:auth:otp_generated",
    LOGGED_IN: "internal:auth:logged_in",
    LOGGED_OUT: "internal:auth:logged_out",
    TOKEN_REFRESHED: "internal:auth:token_refreshed",
    TOKEN_REUSED: "internal:auth:token_reused",               // Security alert: Triggered when token reuse detected
    PASSWORD_RESET_REQUESTED: "internal:auth:password_reset_requested",
    PASSWORD_RESET: "internal:auth:password_reset",
    PASSWORD_CHANGED: "internal:auth:password_changed",
    LOCKOUT_TRIGGERED: "internal:auth:lockout_triggered",     // Triggered on brute-force detection
    
    // Scheduled Account Deletion (30-day grace period)
    ACCOUNT_DELETION_SCHEDULED: "internal:auth:account_deletion_scheduled",
    ACCOUNT_DELETION_INITIATED: "internal:auth:account_deletion_initiated",
    ACCOUNT_DELETION_CANCELLED: "internal:auth:account_deletion_cancelled",
    ACCOUNT_PERMANENTLY_DELETED: "internal:auth:account_permanently_deleted",
    ACCOUNT_RESTORED: "internal:auth:account_restored",

    // Phase 2/3 Additions
    TWO_FACTOR_ENABLED: "internal:auth:2fa_enabled",
    TWO_FACTOR_DISABLED: "internal:auth:2fa_disabled",
    OAUTH_LOGGED_IN: "internal:auth:oauth_logged_in",
  },

  // ==========================================
  // Session Module Events (Device Management)
  // ==========================================
  SESSION: {
    CREATED: "internal:session:created",
    REVOKED: "internal:session:revoked",                   // Triggers socketRegistry to force-disconnect specific device
    ALL_OTHERS_REVOKED: "internal:session:others_revoked",     // Triggers disconnect for all sockets except current
    ALL_REVOKED: "internal:session:all_revoked",           // Triggers disconnect for all sockets
    EXPIRED: "internal:session:expired",
    SUSPICIOUS_ACTIVITY: "internal:session:suspicious_activity", // Location hop / security alert trigger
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
    DELETION_SCHEDULED: "internal:user:deletion_scheduled",       // Soft deletion initiated (30-day grace period)
    PERMANENTLY_DELETED: "internal:user:permanently_deleted",     // 30 days elapsed -> purge MongoDB record & Cloudinary media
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
    INVITE_GENERATED: "internal:group:invite_generated",
    INVITE_RESET: "internal:group:invite_reset",
    INVITE_REVOKED: "internal:group:invite_revoked",
    INVITE_EXPIRED: "internal:group:invite_expired",
    INVITE_JOIN_SUCCEEDED: "internal:group:invite_join_succeeded",
  },

  // ==========================================
  // Notification Events (Internal EventBus)
  // ==========================================
  NOTIFICATION: {
    // Fired when a new notification is generated in the database.
    // Role: Triggers real-time WebSocket pushes (notification:new), increments unread badge counts, and enqueues external push/email jobs.
    CREATED: "internal:notification:created",

    // Fired when a user reads a single notification.
    // Role: Syncs the read state to all other active devices/tabs of the user and decrements the unread count by 1.
    READ: "internal:notification:read",

    // Fired when a user bulk-marks a selected array of notifications as read.
    // Role: Allows atomic cache invalidation and a single batched WebSocket sync instead of flooding the network with multiple single-read events.
    READ_MANY: "internal:notification:read_many",

    // Fired when the user clicks "Mark all as read" across their entire inbox.
    // Role: Immediately resets the user's unread counter cache to 0 and broadcasts a global badge reset event across all connected clients.
    ALL_READ: "internal:notification:all_read",

    // Fired when a single notification is soft-deleted by the user.
    // Role: Instructs active frontend views to remove the item from the notification tray and updates unread badge counts if the deleted item was unread.
    DELETED: "internal:notification:deleted",

    // Fired when multiple notifications are selected and deleted in a batch operation.
    // Role: Performs a single batched UI removal and cache refresh across all active devices without duplicate database lookups.
    DELETED_MANY: "internal:notification:deleted_many",

    // Fired when a notification is confirmed delivered to the recipient client device or external push gateway.
    // Role: Updates delivery timestamps (deliveredAt) and delivery tracking status (isDelivered) for transport acknowledgment.
    DELIVERED: "internal:notification:delivered",

    // 🔥 7-Day Inactivity Digest Event (Rules 1 - 11)
    DIGEST_GENERATED: "internal:notification:digest_generated",
  },

  // ==========================================
  // Contact Us Module Events
  // ==========================================
  CONTACT: {
    INQUIRY_SUBMITTED: "internal:contact:inquiry_submitted",
  },

  // Internal System/Socket Events
  // ==========================================
  SYSTEM: {
    ERROR: "internal:system:error",
    TRIGGER_INACTIVITY_DIGEST_CRON: "internal:system:trigger_inactivity_digest_cron",
  }
});

module.exports = EVENT_CONSTANTS;