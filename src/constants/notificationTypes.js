/**
 * Triggers for in-app or push notifications
 */
const NOTIFICATION_TYPES = Object.freeze({
  NEW_MESSAGE: "new_message",
  GROUP_INVITE: "group_invite",
  MENTION: "mention", // e.g., @username
  MISSED_CALL: "missed_call",
  SYSTEM_ALERT: "system_alert", // e.g., maintenance warnings

  // ========================
  // CHAT MODULE NOTIFICATIONS
  // ========================
  CHAT_CREATED: "chat_created", // "User [X] started a new chat with you"
  
  // ========================
  // NEW: GROUP MODULE NOTIFICATIONS
  // ========================
  GROUP_JOIN_REQUEST: "group_join_request",         // "User [X] requested to join [Group]"
  GROUP_REQUEST_APPROVED: "group_request_approved", // "Your request to join [Group] was approved"
  GROUP_REQUEST_REJECTED: "group_request_rejected", // 🔥 NEW: "Your request to join [Group] was denied"
  GROUP_ROLE_UPDATED: "group_role_updated",         // "You are now an Admin of [Group]"
  GROUP_OWNERSHIP_TRANSFERRED: "group_ownership_transferred", // 🔥 NEW: "You are now the Owner of [Group]"
  ADDED_TO_GROUP: "added_to_group",                 // "You were added to [Group] by [User]"
  REMOVED_FROM_GROUP: "removed_from_group",         // "You were removed from [Group]"
});

module.exports = NOTIFICATION_TYPES;