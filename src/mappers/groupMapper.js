const UserMapper = require("./userMapper");
const MessageMapper = require("./messageMapper");
const { ROLES, APP_CONSTANTS } = require("../constants"); // 🔥 NEW: Imported ROLES and Constants

const deriveInviteStatus = (group) => {
  if (!group?.inviteCode && !group?.inviteCodeHash) {
    return group?.inviteRevokedAt ? "REVOKED" : "NO_INVITE";
  }
  if (group.inviteCodeExpiresAt && new Date(group.inviteCodeExpiresAt) <= new Date()) {
    return "EXPIRED";
  }
  if (group.inviteMaxUses && (group.inviteUseCount || 0) >= group.inviteMaxUses) {
    return "EXHAUSTED";
  }
  return "ACTIVE";
};

const GroupMapper = {
  toInboxResponse: (group) => {
    if (!group) return null;

    return {
      id: group._id.toString(),
      groupId: group._id.toString(),
      isGroupChat: true,
      name: group.name,
      avatar: group.avatar || null,
      
      membersCount: group.members ? group.members.length : 0,
      isEncrypted: Boolean(group.isEncrypted),
      currentKeyVersion: group.currentKeyVersion || 1,
      lastMessage: MessageMapper.toPreviewResponse(group.lastMessage),
      updatedAt: group.updatedAt,
      // Added lastActivity to support the new sorting requirements
      lastActivity: group.lastActivity || group.updatedAt,
    };
  },

  // Added currentUserId as a second parameter
  toGroupDetailResponse: (group, currentUserId = null) => {
    if (!group) return null;

    // Hoist the creator and admin IDs to perform the authorization check safely
    const creatorIdStr = group.creator._id ? group.creator._id.toString() : group.creator.toString();
    const adminIds = group.admins ? group.admins.map(admin => admin._id ? admin._id.toString() : admin.toString()) : [];
    
    // 🔥 UPDATED: Renamed to a broader variable name for both Invite Code and Pending Requests
    let isAuthorizedAdmin = false;
    if (currentUserId) {
      const userIdStr = currentUserId.toString();
      isAuthorizedAdmin = (creatorIdStr === userIdStr) || adminIds.includes(userIdStr);
    }

    return {
      id: group._id.toString(),
      name: group.name,
      description: group.description,
      avatar: group.avatar || null,
      isPublic: group.isPublic,
      isEncrypted: Boolean(group.isEncrypted),
      currentKeyVersion: group.currentKeyVersion || 1,
      
      // Use the safely extracted variables from above
      creatorId: creatorIdStr,
      admins: adminIds,
      
      // Adapted your exact previous logic to handle the new { user, role } schema safely
      members: group.members.map(memberObj => {
        // Safely extract the user (handles both the new object schema and legacy flat IDs)
        const userData = memberObj.user || memberObj;
        
        return {
          user: userData._id ? UserMapper.toUserResponse(userData) : userData.toString(),
          role: memberObj.role || ROLES.GROUP.MEMBER,
          joinedAt: memberObj.joinedAt
        };
      }),

      // ==========================================
      // Group Settings & Strategy Requirements
      // ==========================================
      
      // 🔥 UPDATED: Using the renamed variable
      inviteCode: isAuthorizedAdmin ? (group.inviteCode || null) : null,
      inviteStatus: isAuthorizedAdmin ? deriveInviteStatus(group) : null,
      inviteCodeExpiresAt: isAuthorizedAdmin ? (group.inviteCodeExpiresAt || null) : null,
      inviteMaxUses: isAuthorizedAdmin ? (group.inviteMaxUses ?? null) : null,
      inviteUseCount: isAuthorizedAdmin ? (group.inviteUseCount || 0) : 0,
      inviteRemainingUses: isAuthorizedAdmin && group.inviteMaxUses
        ? Math.max(0, group.inviteMaxUses - (group.inviteUseCount || 0))
        : null,
      inviteCreatedAt: isAuthorizedAdmin ? (group.inviteCreatedAt || null) : null,
      inviteCreatedBy: isAuthorizedAdmin && group.inviteCreatedBy
        ? (group.inviteCreatedBy._id ? UserMapper.toUserResponse(group.inviteCreatedBy) : group.inviteCreatedBy.toString())
        : null,
      inviteLastUsedAt: isAuthorizedAdmin ? (group.inviteLastUsedAt || null) : null,
      inviteRevokedAt: isAuthorizedAdmin ? (group.inviteRevokedAt || null) : null,
      inviteVersion: isAuthorizedAdmin ? (group.inviteVersion || 0) : 0,
      
      maxMembers: group.maxMembers || APP_CONSTANTS.GROUP.MAX_MEMBERS, 
      
      // Dynamic Group Permissions
      allowMemberAdd: group.allowMemberAdd,
      allowMemberInvite: group.allowMemberInvite,
      allowMemberEditInfo: group.allowMemberEditInfo,
      allowMemberSendMessages: group.allowMemberSendMessages,
      requireApprovalOnInvite: Boolean(group.requireApprovalOnInvite),

      // 🔥 UPDATED: Now it ACTUALLY checks if the user is an admin before revealing pending requests
      pendingRequests: (isAuthorizedAdmin && group.pendingRequests) ? group.pendingRequests.map(req => {
        const reqUser = req.user || req;
        return {
          user: reqUser._id ? UserMapper.toUserResponse(reqUser) : reqUser.toString(),
          requestedAt: req.requestedAt
        };
      }) : [],
      
      createdAt: group.createdAt,
    };
  }
};

module.exports = GroupMapper;