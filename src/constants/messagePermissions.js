/**
 * Defines all actionable permissions for messages across direct chats and groups.
 * Used by authorization middlewares and frontend UI to enable/disable buttons.
 */
const MESSAGE_PERMISSIONS = Object.freeze({
  // What actions can be performed on a message
  ACTIONS: {
    EDIT: "action:edit_message",
    DELETE_FOR_ME: "action:delete_for_me",
    DELETE_FOR_ALL: "action:delete_for_all",
    FORWARD: "action:forward_message",
    REPLY: "action:reply_message",
    REACT: "action:react_message",
    PIN: "action:pin_message",
    DOWNLOAD_ATTACHMENT: "action:download_attachment",
    STAR: "action:star_message" // 🔥 NEW: Added for Phase 2
  },

  // Who is authorized to perform those actions
  ACCESS_LEVELS: {
    SENDER_ONLY: "access:sender_only", // e.g., Only the sender can EDIT their message
    ADMIN_ONLY: "access:admin_only",   // e.g., Only group admins can PIN a message
    GROUP_MEMBER: "access:group_member", // e.g., Any active member can REACT
    ANYONE: "access:anyone",           // Broadest permission
    SYSTEM: "access:system_only"       // e.g., User cannot edit an auto-generated system message
  }
});

module.exports = MESSAGE_PERMISSIONS;