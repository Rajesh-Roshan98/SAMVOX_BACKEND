/**
 * Standardized API Response Messages
 */
const API_MESSAGES = Object.freeze({
  SUCCESS: "Request successful.",
  CREATED: "Resource created successfully.",
  UPDATED: "Resource updated successfully.",
  DELETED: "Resource deleted successfully.",
  
  // Auth Messages
  LOGIN_SUCCESS: "Logged in successfully.",
  LOGOUT_SUCCESS: "Logged out successfully.",
  TOKEN_REFRESHED: "Token refreshed successfully.",
  UNAUTHORIZED: "Unauthorized access. Please log in.",
  FORBIDDEN: "You do not have permission to perform this action.",
  INVALID_CREDENTIALS: "Invalid email or password.",
  
  // 🔥 NEW: Profile Messages
  PROFILE_FETCHED: "Profile fetched successfully.",
  PUBLIC_PROFILE_FETCHED: "Public profile fetched.",
  PROFILE_UPDATED: "Profile updated successfully.",
  AVATAR_DELETED: "Avatar removed successfully.",

  // 🔥 NEW: Upload & Media Messages
  AVATAR_UPLOADED: "Avatar uploaded successfully.",
  COVER_UPLOADED: "Cover image uploaded successfully.",
  CHAT_MEDIA_UPLOADED: "Chat media uploaded successfully.",
  VOICE_UPLOADED: "Voice message uploaded successfully.",
  GROUP_ICON_UPLOADED: "Group icon uploaded successfully.",
  ATTACHMENT_UPLOADED: "Attachment uploaded successfully.",
  MULTIPLE_FILES_UPLOADED: "Multiple files uploaded successfully.",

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
  
  // General Errors
  SERVER_ERROR: "An internal server error occurred.",
  VALIDATION_ERROR: "Validation failed. Please check your inputs.",
  NOT_FOUND: "The requested resource was not found.",
  ROUTE_NOT_FOUND: "API route does not exist.",
  // 🔥 NEW: System Messages
  MAINTENANCE_ACTIVE: "SAMVOX is currently undergoing scheduled maintenance. Please try again later.",
});

module.exports = API_MESSAGES;