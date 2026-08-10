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

  // Auth Messages
  LOGIN_SUCCESS: "Logged in successfully.",
  LOGOUT_SUCCESS: "Logged out successfully.",
  TOKEN_REFRESHED: "Token refreshed successfully.",
  UNAUTHORIZED: "Unauthorized access. Please log in.",
  FORBIDDEN: "You do not have permission to perform this action.",
  INVALID_CREDENTIALS: "Invalid email or password.",
  // 🔥 NEW: Added for socketAuthMiddleware
  TOKEN_MISSING: "Authentication error: Token missing.",
  TOKEN_INVALID: "Authentication error: Invalid or expired token.",
  SOCKET_AUTH_FAILED: "Socket authentication failed.",
  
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
  TWO_FACTOR_DISABLED: "Two-factor authentication disabled successfully.",// Call/Chat rejection message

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
  GROUP_INVITE_LINK_REVOKED: "Invite link revoked successfully.",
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
  
  SERVER_ERROR: "An internal server error occurred.",
  VALIDATION_ERROR: "Validation failed. Please check your inputs.",
  NOT_FOUND: "The requested resource was not found.",
  ROUTE_NOT_FOUND: "API route does not exist.",
  // ==========================================
  // Security & Rate Limiting Messages
  // ==========================================
  CONNECTION_RATE_LIMIT: "Rate limit exceeded: Too many connection attempts.",
  SOCKET_RATE_LIMIT: "You are sending requests too quickly. Please slow down.",
  MAINTENANCE_ACTIVE: "SAMVOX is currently undergoing scheduled maintenance. Please try again later.",
  ENDPOINT_MAINTENANCE_ACTIVE: "This feature is currently unavailable. Please try again later.",
});

module.exports = API_MESSAGES;