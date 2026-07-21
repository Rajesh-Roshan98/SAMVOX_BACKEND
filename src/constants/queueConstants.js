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
    // 🔥 ADDED: A queue for automated background maintenance
    SYSTEM: "SystemQueue",
  },
  
  // 2. Specific Job Names (Used in switch statements & interceptors)
  JOBS: {
    // 🔥 ADD THESE: Email Jobs
    WELCOME_EMAIL: "send_welcome_email",
    PASSWORD_RESET_EMAIL: "send_password_reset_email",

    // Media Jobs
    DELETE_AVATAR: "delete_old_avatar",
    PROCESS_THUMBNAIL: "process_video_thumbnail",
    
    // Notification Jobs
    PUSH_DIRECT: "send_direct_push",
    PUSH_GROUP: "send_group_push",
    PUSH_MENTION: "send_mention_push", // 🔥 ADDED THIS LINE
    // 🔥 ADDED: System Cleanup Jobs (For our soft-delete feature)
    CLEANUP_DELETED_MESSAGES: "cleanup_soft_deleted_messages",
  },

  // 3. Redis Connection States
  REDIS_STATUS: {
    CONNECTED: "Connected",
    DISCONNECTED: "Disconnected",
    DISABLED: "Disabled",
  },
});

module.exports = QUEUE_CONSTANTS;