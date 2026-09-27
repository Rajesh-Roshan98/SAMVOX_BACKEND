const { SYSTEM_ROLE_PERMISSIONS, GROUP_ROLE_PERMISSIONS } = require("./roles");
const { ROLES, APP_CONSTANTS } = require("../constants");
const PERMISSIONS = require("./permissions"); // 🔥 NEW: Imported permissions dictionary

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

    // 🔥 SAFEGUARD: Handle populated creator object or raw ObjectId
    const creatorId = group.creator._id ? group.creator._id.toString() : group.creator.toString();
    if (creatorId === targetId) return ROLES.GROUP.CREATOR;
    
    // Safety check in case admins array is undefined (Extreme Lean DB optimization)
    if (group.admins && group.admins.some(id => (id._id ? id._id.toString() : id.toString()) === targetId)) {
      return ROLES.GROUP.ADMIN;
    }
    
    // 🔥 UPDATED: Matches new Group schema where members is an array of objects [{ user: ObjectId }]
    if (group.members && group.members.some(member => {
      if (!member || !member.user) return false;
      const memberId = member.user._id ? member.user._id.toString() : member.user.toString();
      return memberId === targetId;
    })) {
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

    // 1. Check strict baseline permissions from the matrix
    const permissions = GROUP_ROLE_PERMISSIONS[role] || [];
    let hasPerm = permissions.includes(requiredPermission);

    // ==========================================
    // 🔥 NEW: Dynamic Group Settings (Teacher's Strategy)
    // ==========================================
    // 2. If the user is a standard member, check the database toggles
    if (role === ROLES.GROUP.MEMBER) {
      if (requiredPermission === PERMISSIONS.ADD_MEMBERS && group.allowMemberAdd) return true;
      if (requiredPermission === PERMISSIONS.EDIT_GROUP_INFO && group.allowMemberEditInfo) return true;
      if (requiredPermission === PERMISSIONS.MANAGE_INVITE_LINKS && group.allowMemberInvite) return true;
      
      // Override: Muting members (If standard members are blocked from sending messages)
      if (requiredPermission === PERMISSIONS.SEND_MESSAGES && group.allowMemberSendMessages === false) {
        return false;
      }
    }

    return hasPerm;
  },

  /**
   * Entity-level check: Can this user edit/delete this specific message?
   * (They must be the sender OR a System Admin)
   */
  canModifyMessage: (message, currentUser) => {
    // 🔥 SAFEGUARD: Safely extract sender ID whether it is populated or not
    const senderId = message.sender._id ? message.sender._id.toString() : message.sender.toString();
    
    // 🔥 SAFEGUARD: Safely extract current user ID whether your JWT uses _id or userId
    const currentUserId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();

    const isSender = senderId === currentUserId;
    
    // 🔥 UPDATED: Replaced magic string with official constant
    const isSystemAdmin = AccessControl.hasSystemPermission(currentUser.role, PERMISSIONS.DELETE_ANY_MESSAGE);
    
    return isSender || isSystemAdmin;
  },

  // ==========================================
  // 🔥 NEW: Teacher's Security Requirement
  // ==========================================
  /**
   * Entity-level check: Can this user pin a message in this chat/group?
   * Groups: Requires Creator or Admin role.
   * Chats: Requires being a participant.
   */
  canPinMessage: (target, targetModel, currentUser) => {
    // Safely extract current user ID
    const currentUserId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();

    if (targetModel === APP_CONSTANTS.TARGET_MODELS.GROUP) {
      const role = AccessControl.getGroupRole(target, currentUserId);
      // Only Creators and Admins can pin messages in a Group
      return role === ROLES.GROUP.CREATOR || role === ROLES.GROUP.ADMIN;
    } else if (targetModel === APP_CONSTANTS.TARGET_MODELS.CHAT) {
      // In a 1-on-1 Chat, any participant can pin a message
      if (!target.participants) return false;
      return target.participants.some(p => (p.userId?._id || p.userId || p._id || p).toString() === currentUserId);
    }

    return false; // Failsafe fallback
  },

  // ==========================================
  // 🔥 NEW: Explicit Permission Checks (Teacher's Strategy)
  // ==========================================
  
  canAddMember: (group, currentUser) => {
    const userId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();
    return AccessControl.hasGroupPermission(group, userId, PERMISSIONS.ADD_MEMBERS);
  },
  
  canRemoveMember: (group, currentUser) => {
    const userId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();
    return AccessControl.hasGroupPermission(group, userId, PERMISSIONS.REMOVE_MEMBERS);
  },
  
  canEditGroup: (group, currentUser) => {
    const userId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();
    return AccessControl.hasGroupPermission(group, userId, PERMISSIONS.EDIT_GROUP_INFO);
  },
  
  canTransferOwnership: (group, currentUser) => {
    const userId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();
    return AccessControl.hasGroupPermission(group, userId, PERMISSIONS.TRANSFER_OWNERSHIP);
  },
  
  canDeleteGroup: (group, currentUser) => {
    const userId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();
    return AccessControl.hasGroupPermission(group, userId, PERMISSIONS.DELETE_GROUP);
  },

  canManageGroup: (group, currentUser) => {
    const userId = currentUser._id ? currentUser._id.toString() : currentUser.userId.toString();
    const role = AccessControl.getGroupRole(group, userId);
    // Usually, managing group settings is restricted to Creators and Admins
    return role === ROLES.GROUP.CREATOR || role === ROLES.GROUP.ADMIN;
  },

  /**
   * Entity-level check: Is this user a participant of the 1-on-1 chat?
   */
  isChatParticipant: (chat, userId) => {
    if (!chat || !chat.participants) return false;
    
    // Safely extract the ID string
    const targetId = userId._id ? userId._id.toString() : userId.toString();
    
    return chat.participants.some(p => {
      const pId = (p.userId?._id || p.userId || p._id || p).toString();
      return pId === targetId;
    });
  },
};

module.exports = AccessControl;