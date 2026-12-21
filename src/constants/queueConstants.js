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
    // Auth & Session Email Jobs
    OTP_EMAIL: "send_otp_email",                               // Registration, email verification, & resend OTP
    LOGIN_ALERT_EMAIL: "send_login_alert_email",               // Security alert when logging in from a new device/IP
    ACCOUNT_DELETION_EMAIL: "send_account_deletion_email",     // Email notifying user of the 30-day grace period
    ACCOUNT_RESTORED_EMAIL: "send_account_restored_email",     // Email confirming account cancellation/restoration
    
    // Phase 2/3 Advanced Auth Email Jobs
    TWO_FACTOR_OTP_EMAIL: "send_two_factor_otp_email",         // Phase 2: 2FA authentication code email
    MAGIC_LINK_EMAIL: "send_magic_link_email",                 // Phase 3: Passwordless magic login link email

    // Auth & Session Background Workers
    CLEANUP_EXPIRED_OTPS: "cleanup_expired_otps",             // Daily worker to purge used or expired OTP documents
    CLEANUP_EXPIRED_SESSIONS: "cleanup_expired_sessions",     // Sweeps revoked or stale sessions past 30 days
    PERMANENTLY_DELETE_USER_ACCOUNTS: "permanently_delete_user_accounts", // Purges accounts & data after 30-day grace period

    // 🔥 ADD THESE: Email Jobs
    WELCOME_EMAIL: "send_welcome_email",
    PASSWORD_RESET_EMAIL: "send_password_reset_email",
    GROUP_INVITE_EMAIL: "send_group_invite_email", // 🔥 NEW: For groupInviteTemplate.js
    SECURITY_ALERT_EMAIL: "send_security_alert_email", // 🔥 Settings: 2FA / Login alerts
    DATA_EXPORT_EMAIL: "send_data_export_email",
    SEND_EMAIL_DIGEST: "send_email_digest",
    CONTACT_INQUIRY_EMAIL: "send_contact_inquiry_email",
    CONTACT_AUTOREPLY_EMAIL: "send_contact_autoreply_email",

    // Media Jobs
    DELETE_AVATAR: "delete_old_avatar",
    PROCESS_THUMBNAIL: "process_video_thumbnail",
    DELETE_GROUP_AVATAR: "delete_group_avatar", // 🔥 NEW: Cleanup when group is deleted or avatar changed
    DELETE_MEDIA: "delete_media",               // Explicit media deletion by publicId + resourceType
    DELETE_BULK_MEDIA: "delete_bulk_media",     // Bulk media deletion by resource types
    
    // Notification Jobs
    PUSH_DIRECT: "send_direct_push",
    PUSH_GROUP: "send_group_push",
    PUSH_MENTION: "send_mention_push", // 🔥 ADDED THIS LINE
    GROUP_ACTIVITY_PUSH: "send_group_activity_push", // 🔥 NEW: For admin promotions, kicks, and join approvals
    PUSH_GROUP_REMOVED: "send_group_removed_push",
    PUSH_CHAT_CREATED: "send_chat_created_push",
    PUSH_USER_BLOCKED: "send_user_blocked_push",
    PUSH_USER_REPORTED: "send_user_reported_push",
    // In-App, Push & Broadcast Jobs
    PROCESS_BULK_NOTIFICATION: "process_bulk_notification",         // Offloads heavy multi-user notification dispatches
    SCHEDULED_NOTIFICATION: "send_scheduled_notification",          // Processes time-delayed notifications
    SEND_PUSH_REPLY: "send_reply_push",                                 // Push alert when a user receives a direct reply
    
    PUSH_NEW_LOGIN: "send_new_login_push",
    PUSH_ACCOUNT_DELETION_INITIATED: "send_account_deletion_push",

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
    CLEANUP_EXPIRED_NOTIFICATIONS: "cleanup_expired_notifications",   // Weekly cleanup of soft-deleted and expired notifications
  },

  // 3. Redis Connection States
  REDIS_STATUS: {
    CONNECTED: "Connected",
    DISCONNECTED: "Disconnected",
    DISABLED: "Disabled",
  },
});

module.exports = QUEUE_CONSTANTS;