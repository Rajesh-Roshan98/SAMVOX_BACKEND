/**
 * Granular Action Permissions
 * Defines every specific action that can be restricted in the application.
 */
const PERMISSIONS = Object.freeze({
  // System-Level Actions
  MANAGE_USERS: "manage_users",           // Can ban/unban users
  VIEW_ANALYTICS: "view_analytics",       // Can view server health/logs
  DELETE_ANY_MESSAGE: "delete_any_message", // Global moderation
  
  // Group-Level Actions
  SEND_MESSAGES: "send_messages",
  EDIT_GROUP_INFO: "edit_group_info",     // Change name/avatar
  ADD_MEMBERS: "add_members",
  REMOVE_MEMBERS: "remove_members",
  PROMOTE_ADMINS: "promote_admins",
  DELETE_GROUP: "delete_group",
  PIN_MESSAGE: "pin_message",             // 🔥 ADDED: Phase 2 Message Pinning
});

module.exports = PERMISSIONS;