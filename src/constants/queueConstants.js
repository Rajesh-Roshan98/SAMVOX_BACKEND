/**
 * Centralized dictionary for all Redis and Queue-related magic strings.
 * Used to prevent typos and ensure consistency across workers and cache services.
 */
const QUEUE_CONSTANTS = Object.freeze({
  // 1. Queue Names
  NAMES: {
    EMAIL: "EmailQueue",
    MEDIA: "MediaQueue",
    NOTIFICATION: "NotificationQueue",
    SYSTEM: "SystemQueue",
    SETTINGS: "SettingsQueue",
  },
  
  // 2. Specific Job Names (Used in switch statements & interceptors)
  JOBS: {
    // 🔥 ADD THESE: Email Jobs
    WELCOME_EMAIL: "send_welcome_email",
    PASSWORD_RESET_EMAIL: "send_password_reset_email",
    GROUP_INVITE_EMAIL: "send_group_invite_email", // 🔥 NEW: For groupInviteTemplate.js
    SECURITY_ALERT_EMAIL: "send_security_alert_email", // 🔥 Settings: 2FA / Login alerts
    DATA_EXPORT_EMAIL: "send_data_export_email",

    // Media Jobs
    DELETE_AVATAR: "delete_old_avatar",
    PROCESS_THUMBNAIL: "process_video_thumbnail",
    DELETE_GROUP_AVATAR: "delete_group_avatar", // 🔥 NEW: Cleanup when group is deleted or avatar changed
    
    // Notification Jobs
    PUSH_DIRECT: "send_direct_push",
    PUSH_GROUP: "send_group_push",
    PUSH_MENTION: "send_mention_push", // 🔥 ADDED THIS LINE
    GROUP_ACTIVITY_PUSH: "send_group_activity_push", // 🔥 NEW: For admin promotions, kicks, and join approvals
    PUSH_GROUP_REMOVED: "send_group_removed_push",
    PUSH_CHAT_CREATED: "send_chat_created_push",
    PUSH_USER_BLOCKED: "send_user_blocked_push",
    PUSH_USER_REPORTED: "send_user_reported_push",
    SEND_EMAIL_DIGEST: "send_email_digest",
    
    // 🔥 NEW: Exactly matching the names used in groupEvents.js & notificationQueue.js
    PUSH_GROUP_INVITE: "send_group_invite_push",
    PUSH_GROUP_ROLE_CHANGE: "send_group_role_change_push",
    PUSH_GROUP_JOIN_REQUEST: "send_group_join_request_push",
    PUSH_GROUP_REQUEST_APPROVED: "send_group_request_approved_push",

    // 🔥 SETTINGS MODULE JOBS
    EXPORT_USER_DATA: "export_user_data_archive",         // Generates downloadable .zip of user data (Section 1.F)
    PURGE_USER_MEDIA: "purge_user_media_cache",           // Triggered on "Clear Storage" / "Delete Account"
    SYNC_CROSS_DEVICE_SETTINGS: "sync_cross_device_settings", // Offloads multi-device Redis cache sync
    PROCESS_ACCOUNT_DELETION: "process_account_deletion_timer", // Scheduled job for 30-day soft-delete grace period

    // System Cleanup Jobs (For our soft-delete feature)
    CLEANUP_DELETED_MESSAGES: "cleanup_soft_deleted_messages",
    CLEANUP_DELETED_GROUPS: "cleanup_deleted_groups", 
    CLEANUP_EXPIRED_INVITES: "cleanup_expired_invites", // 🔥 NEW: Sweeps and deletes old pending group requests/invites
    CLEANUP_EXPIRED_DATA_EXPORTS: "cleanup_expired_data_exports", // 🔥 Purges old export zip files after 7 days
  },

  // 3. Redis Connection States
  REDIS_STATUS: {
    CONNECTED: "Connected",
    DISCONNECTED: "Disconnected",
    DISABLED: "Disabled",
  },
});

module.exports = QUEUE_CONSTANTS;