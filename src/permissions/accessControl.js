const { SYSTEM_ROLE_PERMISSIONS, GROUP_ROLE_PERMISSIONS } = require("./roles");
const ROLES = require("../constants/roles");

/**
 * Core Access Control Utility
 */
const AccessControl = {
  
  /**
   * Checks if a user's system role allows a specific action.
   */
  hasSystemPermission: (userRole, requiredPermission) => {
    const permissions = SYSTEM_ROLE_PERMISSIONS[userRole] || [];
    return permissions.includes(requiredPermission);
  },

  /**
   * Determines a user's rank within a specific Group document.
   * @param {Object} group - The Mongoose Group document
   * @param {string} userId - The ID of the user to check
   * @returns {string|null} - The user's role, or null if they aren't in the group
   */
  getGroupRole: (group, userId) => {
    const targetId = userId.toString();

    if (group.creator.toString() === targetId) return ROLES.GROUP.CREATOR;
    
    // Safety check in case admins array is undefined (Extreme Lean DB optimization)
    if (group.admins && group.admins.some(id => id.toString() === targetId)) {
      return ROLES.GROUP.ADMIN;
    }
    
    if (group.members && group.members.some(id => id.toString() === targetId)) {
      return ROLES.GROUP.MEMBER;
    }

    return null; // Not a part of this group
  },

  /**
   * Checks if a user has permission to perform an action in a specific group.
   */
  hasGroupPermission: (group, userId, requiredPermission) => {
    const role = AccessControl.getGroupRole(group, userId);
    if (!role) return false;

    const permissions = GROUP_ROLE_PERMISSIONS[role] || [];
    return permissions.includes(requiredPermission);
  },

  /**
   * Entity-level check: Can this user edit/delete this specific message?
   * (They must be the sender OR a System Admin)
   */
  canModifyMessage: (message, currentUser) => {
    const isSender = message.sender.toString() === currentUser.userId.toString();
    const isSystemAdmin = AccessControl.hasSystemPermission(currentUser.role, "delete_any_message");
    
    return isSender || isSystemAdmin;
  }
};

module.exports = AccessControl;