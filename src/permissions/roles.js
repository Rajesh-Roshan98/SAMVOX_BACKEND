const PERMISSIONS = require("./permissions");
const {ROLES} = require("../constants");

/**
 * System Role Matrix
 * What can global users and admins do?
 */
const SYSTEM_ROLE_PERMISSIONS = {
  [ROLES.SYSTEM.USER]: [],
  [ROLES.SYSTEM.MODERATOR]: [
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.DELETE_ANY_MESSAGE,
  ],
  [ROLES.SYSTEM.ADMIN]: [
    PERMISSIONS.MANAGE_USERS,
    PERMISSIONS.DELETE_ANY_MESSAGE,
    PERMISSIONS.VIEW_ANALYTICS,
  ],
};

/**
 * Group Role Matrix
 * What can participants do inside a specific group?
 */
const GROUP_ROLE_PERMISSIONS = {
  [ROLES.GROUP.MEMBER]: [
    PERMISSIONS.SEND_MESSAGES,
    // Note: Permissions like ADD_MEMBERS or EDIT_GROUP_INFO for standard members
    // will be dynamically granted in the controllers based on Group Schema toggles
    // (e.g., allowMemberAdd, allowMemberEditInfo).
  ],
  [ROLES.GROUP.ADMIN]: [
    PERMISSIONS.SEND_MESSAGES,
    PERMISSIONS.EDIT_GROUP_INFO,
    PERMISSIONS.ADD_MEMBERS,
    PERMISSIONS.REMOVE_MEMBERS,
    PERMISSIONS.PIN_MESSAGE, // 🔥 NEW: Phase 2 Message Pinning
    // ==========================================
    // 🔥 NEW: Added from Strategy & Group Model Updates
    // ==========================================
    PERMISSIONS.MANAGE_JOIN_REQUESTS, // Allows approving/rejecting pendingRequests
    PERMISSIONS.MANAGE_INVITE_LINKS,  // Allows generating/revoking inviteCodes
  ],
  [ROLES.GROUP.CREATOR]: [
    PERMISSIONS.SEND_MESSAGES,
    PERMISSIONS.EDIT_GROUP_INFO,
    PERMISSIONS.ADD_MEMBERS,
    PERMISSIONS.REMOVE_MEMBERS,
    PERMISSIONS.PROMOTE_ADMINS,
    PERMISSIONS.DELETE_GROUP, // Only creators can destroy a group
    PERMISSIONS.PIN_MESSAGE, // 🔥 NEW: Phase 2 Message Pinning
    // ==========================================
    // 🔥 NEW: Added from Strategy & Group Model Updates
    // ==========================================
    PERMISSIONS.MANAGE_JOIN_REQUESTS,
    PERMISSIONS.MANAGE_INVITE_LINKS,
    PERMISSIONS.DEMOTE_ADMINS,        // Required for GROUP_014 error logic
    PERMISSIONS.TRANSFER_OWNERSHIP,   // Required for group ownership transferring
  ],
};

module.exports = {
  SYSTEM_ROLE_PERMISSIONS,
  GROUP_ROLE_PERMISSIONS,
};