/**
 * Standardized API Response Messages
 */
const API_MESSAGES = Object.freeze({
  SUCCESS: "Request successful.",
  CREATED: "Resource created successfully.",
  UPDATED: "Resource updated successfully.",
  DELETED: "Resource deleted successfully.",
  
  // 🔥 NEW: Default Fallback Messages
  DEFAULT_SUCCESS: "Success",
  DEFAULT_ERROR: "Something went wrong",

  // ==========================================
  // Auth Module (Authentication & Security)
  // ==========================================
  REGISTER_SUCCESS: "Registration successful. Please verify your email with the OTP sent.",
  EMAIL_VERIFIED: "Email address verified successfully.",
  OTP_SENT: "Verification code sent to your email.",
  LOGIN_SUCCESS: "Logged in successfully.",
  LOGOUT_SUCCESS: "Logged out successfully from this device.",
  LOGOUT_ALL_SUCCESS: "Logged out from all active devices successfully.",
  TOKEN_REFRESHED: "Access token refreshed successfully.",
  UNAUTHORIZED: "Unauthorized access. Please log in.",
  FORBIDDEN: "You do not have permission to perform this action.",
  INVALID_CREDENTIALS: "Invalid email or password.",
  CURRENT_USER_FETCHED: "Current authenticated user profile fetched successfully.",

  // Password Management
  FORGOT_PASSWORD_OTP_SENT: "Password reset OTP sent to your registered email.",
  PASSWORD_RESET_SUCCESS: "Password reset successfully. Please log in with your new password.",
  PASSWORD_CHANGED: "Password changed successfully.",
  ACCOUNT_DELETED: "Account deleted successfully.",

  // Password / Account Management section:
  ACCOUNT_DELETION_SCHEDULED: "Account deletion scheduled. You have 30 days to log back in to restore your account.",
  ACCOUNT_DELETION_CANCELLED: "Account deletion request cancelled. Your account has been fully restored.",

  // Token & Socket Security
  TOKEN_MISSING: "Please sign in to continue.",
  TOKEN_INVALID: "Your session has expired. Please sign in again.",
  SOCKET_AUTH_FAILED: "Unable to connect live updates. Please refresh or sign in again.",
  SESSION_EXPIRED: "Your session has expired or was signed out from another device.",
  USER_NOT_FOUND: "This account could not be found.",

  // Phase 2: Advanced Auth (2FA & Device Alerts)
  TWO_FACTOR_VERIFIED: "Two-factor authentication code verified successfully.",
  TWO_FACTOR_ENABLED_SUCCESS: "Two-factor authentication enabled successfully.",
  TWO_FACTOR_DISABLED_SUCCESS: "Two-factor authentication disabled successfully.",

  // Phase 3: Enterprise Auth (OAuth & Passwordless)
  OAUTH_LOGIN_SUCCESS: "Authenticated successfully via social provider.",
  MAGIC_LINK_SENT: "Magic login link sent to your email.",

  // ==========================================
  // Session Module (Device & Active Connections)
  // ==========================================
  SESSIONS_FETCHED: "Active sessions retrieved successfully.",
  SESSION_DETAILS_FETCHED: "Session details retrieved successfully.",
  SESSION_REVOKED: "Device session terminated successfully.",
  OTHER_SESSIONS_REVOKED: "All other active device sessions terminated successfully.",
  ALL_SESSIONS_REVOKED: "All active device sessions terminated successfully.",

  // Future Session Features
  SESSION_NAME_UPDATED: "Device session renamed successfully.",
  DEVICE_TRUSTED: "Device marked as trusted.",
  DEVICE_UNTRUSTED: "Device removed from trusted list.",
  SESSION_STATS_FETCHED: "Session activity statistics retrieved successfully.",

  // Account Lockout & Security Monitoring
  ACCOUNT_LOCKED_MSG: "Too many unsuccessful sign-in attempts. Please wait a few minutes and try again.",
  
  // Phase 2/3 Future Additions
  BACKUP_CODES_GENERATED: "Backup recovery codes generated successfully.",
  EMAIL_CHANGE_INITIATED: "Verification code sent to your new email address.",
  EMAIL_CHANGED_SUCCESS: "Email address changed successfully.",
  
  // 🔥 NEW: Profile Messages
  PROFILE_FETCHED: "Profile fetched successfully.",
  PUBLIC_PROFILE_FETCHED: "Public profile fetched.",
  PROFILE_UPDATED: "Profile updated successfully.",
  AVATAR_DELETED: "Avatar removed successfully.",
  USERNAME_TAKEN: "This username is already taken. Please choose another one.",

  // 🔥 NEW: Upload & Media Messages
  AVATAR_UPLOADED: "Avatar uploaded successfully.",
  COVER_UPLOADED: "Cover image uploaded successfully.",
  CHAT_MEDIA_UPLOADED: "Chat media uploaded successfully.",
  VOICE_UPLOADED: "Voice message uploaded successfully.",
  GROUP_ICON_UPLOADED: "Group icon uploaded successfully.",
  ATTACHMENT_UPLOADED: "Attachment uploaded successfully.",
  MULTIPLE_FILES_UPLOADED: "Multiple files uploaded successfully.",

  // File & Upload Validation Errors
  COVER_IMAGE_REQUIRED: "Cover image is required.",
  MEDIA_FILE_REQUIRED: "Media file is required.",
  VOICE_FILE_REQUIRED: "Voice file is required.",
  GROUP_ICON_REQUIRED: "Group icon is required.",
  ATTACHMENT_REQUIRED: "Attachment file is required.",
  NO_FILES_PROVIDED: "No files provided.",
  GROUP_ADMIN_ICON_ERROR: "Only group admins can update the icon.",

  // Add a new USER MODULE section:
  USER_FETCHED: "User profile retrieved successfully.",
  USER_SEARCH_SUCCESS: "Users retrieved successfully.",
  USER_BLOCKED_SUCCESS: "User has been blocked.",
  USER_UNBLOCKED_SUCCESS: "User has been unblocked.",
  USER_MUTED_SUCCESS: "User has been muted.",
  USER_UNMUTED_SUCCESS: "User has been unmuted.",
  MUTUAL_GROUPS_FETCHED: "Mutual groups retrieved successfully.",
  RECENT_CONTACTS_FETCHED: "Recent contacts retrieved successfully.",
  SUGGESTIONS_FETCHED: "User suggestions retrieved successfully.",

  // 🚀 Future-Proofing
  USER_REPORTED_SUCCESS: "User has been reported to moderation.", // Trust & Safety
  PRIVACY_UPDATED: "Privacy settings updated successfully.",      // Settings Module integration
  PRESENCE_UPDATED: "Presence status updated successfully.",      // Custom status message updates
  USER_UNAVAILABLE: "This user is currently unavailable.",   
  
  // Settings Module
  SETTINGS_FETCHED: "User settings retrieved successfully.",
  SETTINGS_UPDATED: "Settings updated successfully.",
  SETTINGS_RESET: "Settings restored to baseline defaults.",

  NOTIFICATION_SETTINGS_UPDATED: "Notification preferences updated successfully.",
  CHAT_SETTINGS_UPDATED: "Chat preferences updated successfully.",
  APPEARANCE_UPDATED: "Appearance settings updated successfully.",
  SECURITY_UPDATED: "Security settings updated successfully.",
  DATA_STORAGE_UPDATED: "Data & storage preferences updated successfully.",

  // Future-Proof Settings Operations
  DATA_EXPORT_INITIATED: "Data export process initiated. You will be notified when your archive is ready.",
  CACHE_CLEARED_SUCCESS: "Client application cache cleared successfully.",
  TWO_FACTOR_ENABLED: "Two-factor authentication enabled successfully.",
  TWO_FACTOR_DISABLED: "Two-factor authentication disabled successfully.",

  // ==========================================
  // Notification Module
  // ==========================================
  NOTIFICATION_CREATED: "Notification created successfully.",
  NOTIFICATIONS_FETCHED: "Notifications retrieved successfully.",
  NOTIFICATION_FETCHED: "Notification retrieved successfully.",
  NOTIFICATION_READ: "Notification marked as read.",
  ALL_NOTIFICATIONS_READ: "All notifications marked as read.",
  NOTIFICATIONS_READ_MANY: "Selected notifications marked as read.",
  NOTIFICATION_DELETED: "Notification deleted successfully.",
  NOTIFICATIONS_DELETED: "Selected notifications deleted successfully.",
  UNREAD_COUNT_FETCHED: "Unread notification count retrieved successfully.",

  // Notification Authorization & State Errors
  NOTIFICATION_NOT_FOUND: "Notification not found.",
  NOTIFICATION_ALREADY_READ: "Notification is already marked as read.",
  NOTIFICATION_ACCESS_DENIED: "Unauthorized: You do not have permission to access this notification.",
  NOTIFICATION_ALREADY_DELETED: "Notification has already been deleted.",
  INVALID_NOTIFICATION_TYPE: "Invalid notification type provided.",
  NO_NOTIFICATIONS_SELECTED: "No notification IDs provided for batch operation.",

  // Message Module
  SENT: "Message sent successfully",
  FETCHED: "Messages fetched successfully",
  FETCHED_SINGLE: "Message fetched successfully",
  EDITED: "Message edited successfully",
  MESSAGE_DELETED: "Message deleted successfully",
  REACTION_ADDED: "Reaction applied successfully",
  REACTION_REMOVED: "Reaction removed successfully",
  PINNED: "Message pinned successfully",
  UNPINNED: "Message unpinned successfully",
  STARRED: "Message starred successfully",
  UNSTARRED: "Message unstarred successfully",
  MARKED_SEEN: "Message marked as seen",
  SEARCH_SUCCESS: "Search completed successfully",
  HARD_DELETED: "Message permanently deleted from database",

  // Message & Chat Authorization Errors
  CHAT_ACCESS_DENIED: "Unauthorized: You do not have access to this chat.",
  GROUP_ACCESS_DENIED: "Unauthorized: You are not a member of this group.",
  DELETED_MESSAGE_EDIT_ERROR: "Cannot edit a deleted message.",
  DELETED_MESSAGE_REACT_ERROR: "Cannot react to a deleted message.",

  // ==========================================
  // Chat Module (Conversation Containers)
  // ==========================================
  CHAT_CREATED: "Chat created successfully.",
  CHAT_FETCHED: "Chat details retrieved successfully.",
  CHAT_LIST_FETCHED: "Chat list retrieved successfully.",
  CHAT_ARCHIVED: "Chat archived successfully.",
  CHAT_UNARCHIVED: "Chat unarchived successfully.",
  CHAT_MUTED: "Chat muted successfully.",
  CHAT_UNMUTED: "Chat unmuted successfully.",
  CHAT_PINNED: "Chat pinned successfully.",
  CHAT_UNPINNED: "Chat unpinned successfully.",
  CHAT_DELETED: "Chat deleted for you successfully.",
  CHAT_RESTORED: "Chat restored successfully.",
  CHAT_CLEARED: "Chat history cleared successfully.",
  CHAT_LOCKED: "Chat has been locked.",
  CHAT_UNLOCKED: "Chat has been unlocked.",

  // Group Module
  // Core Operations
  GROUP_CREATED: "Group created successfully.",
  GROUP_FETCHED: "Group details retrieved successfully.",
  GROUP_LIST_FETCHED: "Groups retrieved successfully.",
  GROUP_UPDATED: "Group profile updated successfully.",
  GROUP_DELETED: "Group deleted successfully.",
  GROUP_ICON_UPDATED: "Group icon updated successfully.",
  GROUP_ICON_REMOVED: "Group icon removed successfully.",
  GROUP_SETTINGS_UPDATED: "Group settings updated successfully.",
    
  // Membership Management
  GROUP_MEMBER_ADDED: "Member added to the group successfully.",
  GROUP_MEMBER_REMOVED: "Member removed from the group successfully.",
  GROUP_LEFT: "You have left the group successfully.",
  
  // Roles & Permissions
  GROUP_ADMIN_PROMOTED: "Member promoted to admin successfully.",
  GROUP_ADMIN_DEMOTED: "Admin demoted to member successfully.",
  GROUP_OWNERSHIP_TRANSFERRED: "Group ownership transferred successfully.",
  
  // Invites & Requests
  GROUP_JOIN_REQUEST_SENT: "Group join request sent successfully.",
  GROUP_JOIN_REQUEST_APPROVED: "Join request approved successfully.",
  GROUP_JOIN_REQUEST_REJECTED: "Join request rejected.",
  GROUP_JOIN_REQUEST_CANCELED: "Join request canceled successfully.",
  GROUP_INVITE_SENT: "Group invite sent successfully.",
  GROUP_INVITE_ACCEPTED: "Group invite accepted successfully.",
  GROUP_INVITE_DECLINED: "Group invite declined.",
  GROUP_INVITE_LINK_GENERATED: "Invite link generated successfully.",
  GROUP_INVITE_LINK_RESET: "Invite link reset successfully.",
  GROUP_INVITE_LINK_REVOKED: "Invite link revoked successfully.",
  GROUP_INVITE_PENDING_APPROVAL: "Join request sent for admin approval.",
  GROUP_INVITE_EXPIRED: "This invite link has expired.",
  GROUP_INVITE_REVOKED: "This invite link has been revoked.",
  GROUP_INVITE_EXHAUSTED: "This invite link has reached its maximum usage limit.",
  GROUP_JOINED_VIA_LINK: "Joined group via invite link successfully.",
  
  // Example addition to apiMessages.js or appConstants.js
  VALIDATION: Object.freeze({
    GROUP_NAME_TOO_SHORT: (min) => `Group name must be at least ${min} characters`,
    GROUP_NAME_TOO_LONG: (max) => `Group name cannot exceed ${max} characters`,
    GROUP_DESC_TOO_LONG: (max) => `Group description cannot exceed ${max} characters`,
    GROUP_AVATAR_TOO_LONG: (max) => `Group avatar URL cannot exceed ${max} characters`,
    ATTACHMENT_URL_TOO_LONG: (max) => `Attachment URL cannot exceed ${max} characters`,
    NAME_TOO_LONG: (max) => `Name cannot exceed ${max} characters`,
    BIO_TOO_LONG: (max) => `Bio cannot exceed ${max} characters`,
    AVATAR_TOO_LONG: (max) => `Avatar URL cannot exceed ${max} characters`,
    COVER_IMAGE_TOO_LONG: (max) => `Cover image URL cannot exceed ${max} characters`,
    STATUS_MESSAGE_TOO_LONG: (max) => `Status message cannot exceed ${max} characters`,
    NOTIFICATION_TITLE_TOO_LONG: (max) => `Notification title cannot exceed ${max} characters`,
    NOTIFICATION_BODY_TOO_LONG: (max) => `Notification body cannot exceed ${max} characters`,
  }),

  // Dynamic Permission Errors
  MISSING_PERMISSION: (action) => `Missing permission: ${action}`,
  // General Errors
  // Group & User Business Logic Validation
  CANNOT_REPORT_SELF: "You cannot report yourself.",
  USERS_ALREADY_MEMBERS: "All provided users are already members of this group.",
  CREATOR_LEAVE_ERROR: "Creator must transfer ownership before leaving.",
  CREATOR_REMOVE_ERROR: "The group creator cannot be removed.",
  INVALID_INVITE_CODE: "Invalid or expired invite code.",
  INVALID_SOCKET_ACTION: "Invalid socket action provided.",
  
  SERVER_ERROR: "Something went wrong on our end. Please try again shortly.",
  DB_ERROR: "Service is temporarily busy. Please try again in a moment.",
  SERVICE_UNAVAILABLE: "Service temporarily unavailable. Please try again later.",
  VALIDATION_ERROR: "Please check the highlighted fields and try again.",
  NOT_FOUND: "The requested item could not be found.",
  ROUTE_NOT_FOUND: "The requested action is not available.",
  
  // Account Status & Middleware Interceptions
  ACCOUNT_DELETION_PENDING: "Your account is scheduled for deletion. Please restore your account to continue.",
  ACCOUNT_SUSPENDED: "Your account has been suspended. Please contact support.",

  // ==========================================
  // Security & Rate Limiting Messages
  // ==========================================
  GLOBAL_RATE_LIMIT: "You're making requests a bit too quickly. Please wait a moment and try again.",
  HEALTH_RATE_LIMIT: "Please wait a moment before checking status again.",
  AUTH_RATE_LIMIT: "Too many sign-in attempts. Please wait a few minutes and try again.",
  OTP_RATE_LIMIT: "You've requested several verification codes recently. Please wait a while before trying again.",
  PASSWORD_RESET_RATE_LIMIT: "Too many password reset attempts. Please wait a few minutes and try again.",
  SESSION_RATE_LIMIT: "Please wait a moment before managing device sessions again.",
  MESSAGE_RATE_LIMIT: "You're sending messages too quickly. Please pause for a few seconds.",
  CHAT_RATE_LIMIT: "Too many chat actions at once. Please wait a moment and try again.",
  UPLOAD_RATE_LIMIT: "You've reached the temporary upload limit. Please wait a moment before sharing more files.",
  PROFILE_RATE_LIMIT: "You've updated your profile several times recently. Please try again shortly.",
  GROUP_RATE_LIMIT: "Too many group actions at once. Please wait a moment and try again.",
  USER_RATE_LIMIT: "Too many requests at once. Please wait a moment and try again.",
  SETTINGS_RATE_LIMIT: "Too many settings changes at once. Please wait a moment and try again.",
  DATA_EXPORT_RATE_LIMIT: "You've recently requested a data export. Please wait before requesting another archive.",
  READ_NOTIFICATION_LIMIT: "Please wait a moment before updating more notifications.",
  DELETE_NOTIFICATION_LIMIT: "Please wait a moment before clearing more notifications.",
  CONNECTION_RATE_LIMIT: "Too many connection attempts. Please wait a moment and try again.",
  SOCKET_RATE_LIMIT: "You're acting a bit too fast. Please pause for a few seconds.",
  
  // ==========================================
  // Contact Us Module
  CONTACT_SUBMITTED: "Message sent! We'll get back to you soon.",
  CONTACT_COOLDOWN_ACTIVE: "Please wait a couple of minutes before sending another message.",
  CONTACT_DUPLICATE_MESSAGE: "We already received this message recently. Please wait before submitting it again.",
  CONTACT_RATE_LIMIT: "Too many contact requests from this IP. Please try again in 15 minutes.",

  // Maintenance Messages
  // ==========================================
  MAINTENANCE_ACTIVE: "SAMVOX is currently undergoing scheduled maintenance. Please try again later.",
  ENDPOINT_MAINTENANCE_ACTIVE: "This feature is currently unavailable. Please try again later.",
  OAUTH_DISABLED: "Social authentication is currently unavailable.",
  TWO_FACTOR_FEATURE_DISABLED: "Two-Factor Authentication is currently unavailable.",
});

module.exports = API_MESSAGES;