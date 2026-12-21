const crypto = require("crypto");
const GroupRepository = require("../repositories/groupRepository");
const UserRepository = require("../repositories/userRepository");
const MessageRepository = require("../repositories/messageRepository"); // 🔥 NEW: Imported for message search
const ChatRepository = require("../repositories/chatRepository"); // 🔥 NEW: Imported to generate the Chat Container
const AccessControl = require("../permissions/accessControl");
const PERMISSIONS = require("../permissions/permissions");
const Message = require("../models/Message");

// 🔥 NEW: Imported your DTO and Mapper for Skinny Controller architecture
const GroupDTO = require("../dto/group.dto");
const GroupMapper = require("../mappers/groupMapper");
const ChatDTO = require("../dto/chat.dto"); // 🔥 NEW: Imported to map the Group into a Chat payload

// 🔥 NEW: Imported your enterprise infrastructure
const NotificationService = require("./notificationService");
const PaginationService = require("./paginationService");
const CacheService = require("./cacheService");
const eventBus = require("../events/eventBus");
const { EVENT_CONSTANTS, NOTIFICATION_TYPES, ERROR_CODES, ROLES, APP_CONSTANTS, STATUS_CODES, API_MESSAGES } = require("../constants");

// 🔥 NEW: Imported ApiError for strict enterprise error throwing
const ApiError = require("../utils/ApiError");

const hashInviteToken = (token) =>
  crypto.createHash("sha256").update(String(token || "").trim()).digest("hex");

const deriveInviteMetadata = (group, now = new Date()) => {
  if (!group?.inviteCode && !group?.inviteCodeHash) {
    return {
      status: group?.inviteRevokedAt ? "REVOKED" : "NO_INVITE",
      isExpired: false,
      isUsageExhausted: false,
      remainingUses: null,
    };
  }
  const isExpired = Boolean(group.inviteCodeExpiresAt && new Date(group.inviteCodeExpiresAt) <= now);
  const maxUses = group.inviteMaxUses ?? null;
  const useCount = group.inviteUseCount || 0;
  const isUsageExhausted = Boolean(maxUses && useCount >= maxUses);
  const remainingUses = maxUses ? Math.max(0, maxUses - useCount) : null;

  let status = "ACTIVE";
  if (isExpired) status = "EXPIRED";
  else if (isUsageExhausted) status = "EXHAUSTED";

  return { status, isExpired, isUsageExhausted, remainingUses };
};

const GroupService = {

  // ==========================================
  // Core Group Operations
  // ==========================================

  createGroup: async (body, currentUserId) => {
    // 1. Transform raw body data using the DTO safely inside the service
    const groupData = GroupDTO.toCreateGroup(body, currentUserId);
    const chatContainerPayload = ChatDTO.toCreateGroupChat(body, currentUserId);
    
    // 2. Database Operation (Atomic transaction handled inside GroupRepository)
    const group = await GroupRepository.createGroupWithChat(groupData, chatContainerPayload);

    // 2b. Invalidate inbox & group list caches for creator and all initial members
    const participantIds = [
      ...new Set(
        (group.members || []).map((m) =>
          (m.user?._id || m.user || m).toString()
        )
      ),
    ];
    await Promise.all(
      participantIds.flatMap((memberId) => [
        CacheService.invalidateUserChatListCache(memberId),
        CacheService.invalidateUserGroupsCache(memberId),
      ])
    );

    // 3. Added EventBus trigger
    eventBus.emit(EVENT_CONSTANTS.GROUP.CREATED, {
      groupId: group._id,
      groupData: group,
      creatorId: currentUserId
    });
    
    // 4. Return mapped response
    return GroupMapper.toGroupDetailResponse(group, currentUserId);
  },

  getGroupById: async (groupId, userId) => {
    let group = await GroupRepository.findById(groupId);
    if (!group) {
      const chat = await ChatRepository.findChatById(groupId);
      if (chat?.groupId) {
        group = await GroupRepository.findById(chat.groupId);
      }
    }
    if (!group || group.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
    }
    if (!group.isPublic && !AccessControl.getGroupRole(group, userId)) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);
    }
    
    // Pass through the mapper to hide inviteCodes from non-admins
    return GroupMapper.toGroupDetailResponse(group, userId); 
  },

  updateGroup: async ({ groupId, updatedBy, ...updateData }) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canEdit = AccessControl.hasGroupPermission(group, updatedBy, PERMISSIONS.EDIT_GROUP_INFO);
    if (!canEdit) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    // Use DTO to sanitize incoming update data
    const sanitizedData = GroupDTO.toUpdateGroup(updateData);
    const updatedGroup = await GroupRepository.updateGroup(groupId, sanitizedData);

    // 🔥 FIX: Figure out if the avatar changed so we can tell the event bus to delete the OLD one
    const oldAvatarPublicId = (sanitizedData.avatar && group.avatarPublicId && sanitizedData.avatar !== group.avatar) 
      ? group.avatarPublicId 
      : null;

    // 🔥 Cache Invalidation & Event Sync
    await CacheService.invalidateGroupDetailsCache(groupId);
    eventBus.emit(EVENT_CONSTANTS.GROUP.UPDATED, { groupId, updateData: sanitizedData, updatedBy, oldAvatarPublicId });

    return updatedGroup;
  },

  // ==========================================
  // 🔥 NEW: Dedicated Settings Logic
  // ==========================================
  updateGroupSettings: async ({ groupId, updatedBy, ...settingsData }) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    // Strict Check: Managing settings is exclusively for Creators and Admins
    if (!AccessControl.canManageGroup(group, updatedBy)) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);
    }

    const sanitizedData = GroupDTO.toUpdateGroupSettings(settingsData);
    const updatedGroup = await GroupRepository.updateGroup(groupId, sanitizedData);

    await CacheService.invalidateGroupDetailsCache(groupId);
    
    eventBus.emit(EVENT_CONSTANTS.GROUP.UPDATED, { groupId, updateData: sanitizedData, updatedBy });

    return updatedGroup;
  },

  deleteGroup: async (groupId, requesterId) => {
    // Exact original logic
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    // Strict Permission Check: Only Creators can delete
    const canDelete = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.DELETE_GROUP);
    if (!canDelete) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);
    }

    // You would typically trigger an event here to delete all associated messages
    eventBus.emit(EVENT_CONSTANTS.GROUP.DELETED, { groupId, deletedBy: requesterId, groupData: group });

    // For extreme lean, we might just mark it inactive or delete it entirely
    // 🔥 Swapped to your new softDeleteGroup repository method
    await GroupRepository.softDeleteGroup(groupId);
    
    // 🔥 Cache Cleanup
    await CacheService.invalidateGroupDetailsCache(groupId);
    await CacheService.invalidateGroupMembersCache(groupId);
    
    return true;
  },

  // ==========================================
  // Member Management
  // ==========================================

  addMembers: async (groupId, requesterId, userIdsToAdd) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canAdd = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.ADD_MEMBERS);
    if (!canAdd) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    // ==========================================
    // 🔥 NEW: Teacher's "Prevent Duplicate Members" Rule
    // ==========================================
    const existingMemberIds = group.members.map(m => m.user._id ? m.user._id.toString() : m.user.toString());
    const uniqueUsersToAdd = userIdsToAdd.filter(id => !existingMemberIds.includes(id.toString()));

    if (uniqueUsersToAdd.length === 0) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.USERS_ALREADY_MEMBERS, [], ERROR_CODES.GROUP_003);
    }

    // Check Capacity constraints against the UNIQUE list
    if (group.members.length + uniqueUsersToAdd.length > (group.maxMembers || APP_CONSTANTS.GROUP.MAX_MEMBERS)) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.GROUP_002);
    }

    // Pass only the unique users to the repository
    const updatedGroup = await GroupRepository.addMembers(groupId, uniqueUsersToAdd);

    // 🔥 Trigger infrastructure
    await CacheService.invalidateGroupMembersCache(groupId);
    eventBus.emit(EVENT_CONSTANTS.GROUP.MEMBER_ADDED, { groupId, addedUsersIds: uniqueUsersToAdd, addedBy: requesterId });

    // 🔥 In-App Notification (Teacher's requirement)
    for (const userId of uniqueUsersToAdd) {
      await CacheService.invalidateUserGroupsCache(userId);
      await NotificationService.triggerGroupNotification(
        userId, requesterId, groupId, NOTIFICATION_TYPES.ADDED_TO_GROUP, `You were added to ${group.name}`
      );
    }

    return updatedGroup;
  },

  removeMember: async (groupId, requesterId, targetUserId) => {
    // EXACT original logic wrapping the repository call
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    let result;

    // 1. Is the requester trying to leave on their own? (Always allowed)
    if (requesterId.toString() === targetUserId.toString()) {
      // Prevent Creator from leaving without transferring
      if (group.creator.toString() === targetUserId.toString()) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.CREATOR_LEAVE_ERROR, [], ERROR_CODES.GROUP_011);
      }
      result = await GroupRepository.removeMember(groupId, targetUserId);
      eventBus.emit(EVENT_CONSTANTS.GROUP.MEMBER_LEFT, { groupId, userId: targetUserId });
    } 
    else {
      // 2. Is the requester trying to kick someone else? Check Permissions!
      const canKick = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.REMOVE_MEMBERS);
      if (!canKick) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);
      }

      // 3. Prevent kicking the Creator
      if (group.creator.toString() === targetUserId.toString()) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.CREATOR_REMOVE_ERROR, [], ERROR_CODES.GROUP_009);
      }

      result = await GroupRepository.removeMember(groupId, targetUserId);
      
      // 🔥 Events & Notifications for Kicking
      eventBus.emit(EVENT_CONSTANTS.GROUP.MEMBER_REMOVED, { groupId, removedUserId: targetUserId, removedBy: requesterId });
      await NotificationService.triggerGroupNotification(
        targetUserId, requesterId, groupId, NOTIFICATION_TYPES.REMOVED_FROM_GROUP, `You were removed from ${group.name}`
      );
    }

    if (group.isEncrypted) {
      await GroupRepository.updateGroup(groupId, { rotationRequired: true });
    }

    // Cache cleanups
    await CacheService.invalidateGroupDetailsCache(groupId);
    await CacheService.invalidateGroupMembersCache(groupId);
    await CacheService.invalidateUserGroupsCache(targetUserId);

    return result;
  },

  leaveGroup: async ({ groupId, userId }) => {
    // Fast-path alias that routes into the perfectly validated removeMember function
    return await GroupService.removeMember(groupId, userId, userId);
  },

  // ==========================================
  // Roles & Permissions
  // ==========================================

  promoteAdmin: async (groupId, requesterId, targetUserId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canPromote = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.PROMOTE_ADMINS);
    if (!canPromote) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    const updatedGroup = await GroupRepository.promoteAdmin(groupId, targetUserId);

    await CacheService.invalidateGroupMembersCache(groupId);
    eventBus.emit(EVENT_CONSTANTS.GROUP.ADMIN_PROMOTED, { groupId, targetUserId, promotedBy: requesterId });
    
    await NotificationService.triggerGroupNotification(
      targetUserId, requesterId, groupId, NOTIFICATION_TYPES.GROUP_ROLE_UPDATED, `You are now an Admin of ${group.name}`
    );

    return updatedGroup;
  },

  demoteAdmin: async (groupId, requesterId, targetUserId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canDemote = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.DEMOTE_ADMINS);
    if (!canDemote) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    if (group.creator.toString() === targetUserId.toString()) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.GROUP_014); // Cannot demote creator
    }

    const updatedGroup = await GroupRepository.demoteAdmin(groupId, targetUserId);

    await CacheService.invalidateGroupMembersCache(groupId);
    eventBus.emit(EVENT_CONSTANTS.GROUP.ADMIN_DEMOTED, { groupId, targetUserId, demotedBy: requesterId });

    return updatedGroup;
  },

  transferOwnership: async (groupId, requesterId, newOwnerId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canTransfer = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.TRANSFER_OWNERSHIP);
    if (!canTransfer) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    if (requesterId.toString() === newOwnerId.toString()) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "You are already the owner of this group.", [], ERROR_CODES.GROUP_014);
    }

    const isTargetMember = group.members.some(
      (m) => (m.user?._id ? m.user._id.toString() : m.user.toString()) === newOwnerId.toString()
    );
    if (!isTargetMember) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "New owner must be an existing member of the group.", [], ERROR_CODES.GROUP_004);
    }

    // Keep previous owner in admins, promote new owner, update member roles, and transfer creator
    await GroupRepository.promoteAdmin(groupId, requesterId);
    await GroupRepository.promoteAdmin(groupId, newOwnerId);
    await GroupRepository.updateMemberRole(groupId, newOwnerId, ROLES.GROUP.CREATOR);
    await GroupRepository.updateMemberRole(groupId, requesterId, ROLES.GROUP.ADMIN);
    const updatedGroup = await GroupRepository.transferOwnership(groupId, newOwnerId);

    await CacheService.invalidateGroupDetailsCache(groupId);
    await CacheService.invalidateGroupMembersCache(groupId);
    
    eventBus.emit(EVENT_CONSTANTS.GROUP.OWNER_TRANSFERRED, { groupId, previousOwnerId: requesterId, newOwnerId });
    
    await NotificationService.triggerGroupNotification(
      newOwnerId, requesterId, groupId, NOTIFICATION_TYPES.GROUP_OWNERSHIP_TRANSFERRED, `You are now the Owner of ${group.name}`
    );

    return updatedGroup;
  },

  // ==========================================
  // Invite System
  // ==========================================

  generateInviteLink: async (groupId, requesterId, { expiresInHours = APP_CONSTANTS.GROUP.INVITE_EXPIRY_HOURS, maxUses = null } = {}) => {
    const group = await GroupRepository.findById(groupId);
    if (!group || group.isDeleted) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
    if (group.isArchived) throw new ApiError(STATUS_CODES.BAD_REQUEST, "Cannot manage invite links for an archived group.", [], ERROR_CODES.GROUP_015);

    const canManageLinks = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.MANAGE_INVITE_LINKS);
    if (!canManageLinks) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    const isReset = Boolean(group.inviteCode || group.inviteCodeHash);
    const now = new Date();
    const inviteCode = crypto.randomBytes(8).toString("hex");
    const inviteCodeHash = hashInviteToken(inviteCode);
    const inviteCodeExpiresAt =
      typeof expiresInHours === "number" && expiresInHours > 0
        ? new Date(now.getTime() + expiresInHours * 60 * 60 * 1000)
        : null;
    const inviteMaxUses = typeof maxUses === "number" && maxUses > 0 ? maxUses : null;
    const nextVersion = (group.inviteVersion || 0) + 1;

    const updatedGroup = await GroupRepository.updateGroup(groupId, {
      inviteCode,
      inviteCodeHash,
      inviteCodeExpiresAt,
      inviteMaxUses,
      inviteUseCount: 0,
      inviteCreatedAt: now,
      inviteCreatedBy: requesterId,
      inviteLastUsedAt: null,
      inviteRevokedAt: null,
      inviteVersion: nextVersion,
    });

    await CacheService.invalidateGroupDetailsCache(groupId);

    eventBus.emit(
      isReset ? EVENT_CONSTANTS.GROUP.INVITE_RESET : EVENT_CONSTANTS.GROUP.INVITE_GENERATED,
      {
        groupId,
        actorId: requesterId,
        inviteVersion: nextVersion,
        expiresAt: inviteCodeExpiresAt,
        maxUses: inviteMaxUses,
      }
    );

    return {
      isReset,
      inviteCode: updatedGroup.inviteCode,
      status: "ACTIVE",
      inviteCodeExpiresAt: updatedGroup.inviteCodeExpiresAt || null,
      inviteMaxUses: updatedGroup.inviteMaxUses ?? null,
      inviteUseCount: 0,
      remainingUses: updatedGroup.inviteMaxUses ?? null,
      requireApprovalOnInvite: Boolean(updatedGroup.requireApprovalOnInvite),
      inviteCreatedAt: updatedGroup.inviteCreatedAt,
      inviteCreatedBy: requesterId,
      inviteLastUsedAt: null,
      inviteVersion: updatedGroup.inviteVersion || nextVersion,
    };
  },

  revokeInviteLink: async (groupId, requesterId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group || group.isDeleted) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canManageLinks = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.MANAGE_INVITE_LINKS);
    if (!canManageLinks) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    const revokedAt = new Date();
    const nextVersion = (group.inviteVersion || 0) + 1;

    // Use $unset so MongoDB's unique sparse index ignores groups without an inviteCode/hash
    await GroupRepository.updateGroup(groupId, {
      $unset: { inviteCode: 1, inviteCodeHash: 1, inviteCodeExpiresAt: 1 },
      inviteMaxUses: null,
      inviteUseCount: 0,
      inviteRevokedAt: revokedAt,
      inviteVersion: nextVersion,
    });
    await CacheService.invalidateGroupDetailsCache(groupId);

    eventBus.emit(EVENT_CONSTANTS.GROUP.INVITE_REVOKED, {
      groupId,
      revokedBy: requesterId,
      revokedAt,
      inviteVersion: nextVersion,
    });

    return {
      status: "REVOKED",
      inviteRevokedAt: revokedAt,
      inviteVersion: nextVersion,
    };
  },

  getInvitePreview: async (inviteCode, userId) => {
    const inviteCodeHash = hashInviteToken(inviteCode);
    const group = await GroupRepository.findByInviteCode(inviteCode, inviteCodeHash);
    if (!group || group.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.INVALID_INVITE_CODE, [], ERROR_CODES.GROUP_007);
    }

    const now = new Date();
    const { status, isExpired, isUsageExhausted, remainingUses } = deriveInviteMetadata(group, now);
    const isAlreadyMember = group.members.some((m) => (m.user._id || m.user).toString() === userId.toString());
    const hasPendingRequest = Boolean(
      group.pendingRequests?.some((r) => (r.user._id || r.user).toString() === userId.toString())
    );

    return {
      id: group._id,
      name: group.name,
      description: group.description || "",
      avatar: group.avatar || null,
      memberCount: group.members?.length || 0,
      maxMembers: group.maxMembers || APP_CONSTANTS.GROUP.MAX_MEMBERS,
      isPublic: Boolean(group.isPublic),
      isArchived: Boolean(group.isArchived),
      status,
      requireApprovalOnInvite: Boolean(group.requireApprovalOnInvite),
      inviteCodeExpiresAt: group.inviteCodeExpiresAt || null,
      remainingUses,
      isExpired,
      isUsageExhausted,
      isAlreadyMember,
      hasPendingRequest,
    };
  },

  joinViaInvite: async (inviteCode, userId) => {
    const requestingUser = await UserRepository.findById(userId);
    if (!requestingUser || requestingUser.isDeleted || requestingUser.isSuspended) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Your account is not eligible to join groups.", [], ERROR_CODES.GROUP_019);
    }

    const inviteCodeHash = hashInviteToken(inviteCode);
    const group = await GroupRepository.findByInviteCode(inviteCode, inviteCodeHash);
    if (!group || group.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.INVALID_INVITE_CODE, [], ERROR_CODES.GROUP_007);
    }
    if (group.isArchived) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Cannot join an archived group.", [], ERROR_CODES.GROUP_015);
    }
    if (!group.allowMemberAdd && !group.isPublic) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_016);
    }

    const now = new Date();
    const { status, isExpired, isUsageExhausted } = deriveInviteMetadata(group, now);
    if (status === "REVOKED") {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.GROUP_INVITE_REVOKED, [], ERROR_CODES.GROUP_017);
    }
    if (isExpired) {
      eventBus.emit(EVENT_CONSTANTS.GROUP.INVITE_EXPIRED, { groupId: group._id, userId });
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.GROUP_INVITE_EXPIRED, [], ERROR_CODES.GROUP_008);
    }
    if (isUsageExhausted) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.GROUP_INVITE_EXHAUSTED, [], ERROR_CODES.GROUP_018);
    }

    const isMember = group.members.some((m) => (m.user._id || m.user).toString() === userId.toString());
    if (isMember) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "You are already a member of this group.", [], ERROR_CODES.GROUP_003);
    }

    const effectiveMaxMembers = group.maxMembers || APP_CONSTANTS.GROUP.MAX_MEMBERS;
    if (group.members.length >= effectiveMaxMembers) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "This group has reached its maximum member capacity.", [], ERROR_CODES.GROUP_002);
    }

    // Approval-required mode: inviteMaxUses counts successful memberships, not pending requests
    if (group.requireApprovalOnInvite) {
      const isPending = group.pendingRequests?.some((r) => (r.user._id || r.user).toString() === userId.toString());
      if (isPending) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "A join request is already pending approval.", [], ERROR_CODES.GROUP_005);
      }

      const requestedGroup = await GroupRepository.atomicAddJoinRequest({
        groupId: group._id,
        inviteCode,
        inviteCodeHash,
        userId,
        maxMembers: effectiveMaxMembers,
        now,
      });

      if (!requestedGroup) {
        throw new ApiError(STATUS_CODES.CONFLICT, "Unable to submit join request. Please retry.", [], ERROR_CODES.GROUP_005);
      }

      await CacheService.invalidateGroupDetailsCache(group._id);
      const adminIds = (group.admins || []).map((a) => (a._id || a).toString());
      eventBus.emit(EVENT_CONSTANTS.GROUP.JOIN_REQUEST_RECEIVED, {
        groupId: group._id,
        userId,
        adminIds,
      });

      await Promise.all(
        adminIds.map((adminId) =>
          NotificationService.triggerGroupNotification(
            adminId,
            userId,
            group._id,
            NOTIFICATION_TYPES.GROUP_JOIN_REQUEST,
            `${requestingUser.name || "A user"} requested to join ${group.name}`
          ).catch(() => {})
        )
      );

      return { pendingApproval: true, status: "PENDING_APPROVAL", groupId: group._id, name: group.name };
    }

    // Atomic conditional DB update prevents concurrent joins from exceeding inviteMaxUses or maxMembers
    const updatedGroup = await GroupRepository.atomicJoinViaInvite({
      groupId: group._id,
      inviteCode,
      inviteCodeHash,
      userId,
      maxMembers: effectiveMaxMembers,
      now,
    });

    if (!updatedGroup) {
      const latest = await GroupRepository.findById(group._id);
      if (!latest || latest.isDeleted) {
        throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
      }
      if (latest.inviteMaxUses && (latest.inviteUseCount || 0) >= latest.inviteMaxUses) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.GROUP_INVITE_EXHAUSTED, [], ERROR_CODES.GROUP_018);
      }
      if (latest.members?.length >= (latest.maxMembers || effectiveMaxMembers)) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "This group has reached its maximum member capacity.", [], ERROR_CODES.GROUP_002);
      }
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.INVALID_INVITE_CODE, [], ERROR_CODES.GROUP_007);
    }

    await CacheService.invalidateGroupDetailsCache(group._id);
    await CacheService.invalidateGroupMembersCache(group._id);
    await CacheService.invalidateUserGroupsCache(userId);

    eventBus.emit(EVENT_CONSTANTS.GROUP.MEMBER_ADDED, { groupId: group._id, addedUsersIds: [userId], addedBy: userId });
    eventBus.emit(EVENT_CONSTANTS.GROUP.INVITE_JOIN_SUCCEEDED, { groupId: group._id, userId });

    return updatedGroup;
  },

  // ==========================================
  // Private Group Join Requests
  // ==========================================

  requestJoin: async ({ groupId, userId }) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
    
    if (group.isPublic) {
      const isMember = group.members.some((m) => (m.user._id || m.user).toString() === userId.toString());
      if (isMember) throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.GROUP_003);
      const updatedGroup = await GroupRepository.addMembers(group._id, [userId]);
      await CacheService.invalidateGroupMembersCache(group._id);
      await CacheService.invalidateUserGroupsCache(userId);
      return updatedGroup;
    }

    const isPending = group.pendingRequests?.some(r => r.user.toString() === userId.toString());
    if (isPending) throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.GROUP_005);

    await GroupRepository.addJoinRequest(groupId, userId);
    
    eventBus.emit(EVENT_CONSTANTS.GROUP.JOIN_REQUEST_RECEIVED, { 
      groupId, 
      userId, 
      adminIds: group.admins 
    });

    return true;
  },

  approveRequest: async (groupId, requesterId, targetUserId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canApprove = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.MANAGE_JOIN_REQUESTS);
    if (!canApprove) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    if (group.members.length >= (group.maxMembers || APP_CONSTANTS.GROUP.MAX_MEMBERS)) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.GROUP_002);
    }

    const updatedGroup = await GroupRepository.approveRequest(groupId, targetUserId);

    await CacheService.invalidateGroupDetailsCache(groupId);
    await CacheService.invalidateGroupMembersCache(groupId);
    await CacheService.invalidateUserGroupsCache(targetUserId);

    eventBus.emit(EVENT_CONSTANTS.GROUP.JOIN_REQUEST_APPROVED, { groupId, userId: targetUserId, approvedBy: requesterId });
    
    // 🔥 Notification
    await NotificationService.triggerGroupNotification(
      targetUserId, requesterId, groupId, NOTIFICATION_TYPES.GROUP_REQUEST_APPROVED, `Your request to join ${group.name} was approved`
    );

    return updatedGroup;
  },

  rejectRequest: async (groupId, requesterId, targetUserId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    const canReject = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.MANAGE_JOIN_REQUESTS);
    if (!canReject) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    await GroupRepository.rejectRequest(groupId, targetUserId);
    await CacheService.invalidateGroupDetailsCache(groupId);
    
    eventBus.emit(EVENT_CONSTANTS.GROUP.JOIN_REQUEST_REJECTED, { groupId, userId: targetUserId, rejectedBy: requesterId });
    
    // 🔥 Notification
    await NotificationService.triggerGroupNotification(
      targetUserId, requesterId, groupId, NOTIFICATION_TYPES.GROUP_REQUEST_REJECTED, `Your request to join ${group.name} was denied`
    );

    return true;
  },

  // ==========================================
  // Data Retrieval & Search
  // ==========================================

  getUserGroups: async (userId) => {
    // 🔥 FIX: Correctly calls getUserGroups from the repository
    const groups = await GroupRepository.getUserGroups(userId);
    
    // Instantly map the array for the inbox view
    return groups.map(group => GroupMapper.toInboxResponse(group));
  },

  searchMembers: async (groupId, searchQuery, page, limit, requesterId = null) => {
    const group = await GroupRepository.findById(groupId);
    if (!group || group.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
    }
    if (!group.isPublic && (!requesterId || !AccessControl.getGroupRole(group, requesterId))) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);
    }

    const lowerQuery = searchQuery.toLowerCase();
    
    // 🔥 FIX: Removed 'return' so we can capture the result in a variable
    const filteredMembers = group.members.filter(m => {
      const user = m.user;
      return (
        user.name?.toLowerCase().includes(lowerQuery) || 
        user.username?.toLowerCase().includes(lowerQuery)
      );
    });

    // 🔥 FIX: Now this line is reachable and 'filteredMembers' is defined!
    return PaginationService.paginateArray(filteredMembers, page, limit);
  },

  searchGroupMessages: async (groupId, searchQuery, userId, page, limit) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);

    // Verify user is a member before letting them search messages
    const isMember = group.members.some(m => (m.user._id ? m.user._id.toString() : m.user.toString()) === userId.toString());
    if (!isMember) throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);

    // 1. Fetch the sliced array of messages for this page
    const parsedPage = parseInt(page, 10) || APP_CONSTANTS.DEFAULT_PAGE;
    const parsedLimit = parseInt(limit, 10) || APP_CONSTANTS.DEFAULT_LIMIT;

    // Call searchMessages instead, and pass searchQuery FIRST!
    const messages = await MessageRepository.searchMessages(searchQuery, groupId, parsedPage, parsedLimit);

    // 2. 🔥 NEW: Fetch the total count of matches safely (escaped regex)
    const safeQuery = String(searchQuery || "").slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const totalItems = await Message.countDocuments({
      targetId: groupId,
      content: { $regex: safeQuery, $options: "i" }
    });

    // 3. Return the exact same structure you used in MessageService
    return {
      data: messages,
      totalItems: totalItems
    };
  },

  getGroupStats: async (groupId, requesterId = null) => {
    const group = await GroupRepository.findById(groupId);
    if (!group || group.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
    }
    if (!group.isPublic && requesterId && !AccessControl.getGroupRole(group, requesterId)) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.GROUP_009);
    }

    return {
      totalMembers: group.members.length,
      totalAdmins: group.admins?.length || 0,
      pendingRequests: group.pendingRequests?.length || 0,
      isPublic: group.isPublic,
      capacity: `${group.members.length} / ${group.maxMembers || APP_CONSTANTS.GROUP.MAX_MEMBERS}`
    };
  },

  // ==========================================
  // E2EE Group Room Keys (Phase 4)
  // ==========================================

  getGroupKeys: async (groupId, userId) => {
    const Group = require("../models/Group");
    const group = await Group.findById(groupId).select(
      "_id members isEncrypted currentKeyVersion groupKeys isDeleted"
    );
    if (!group || group.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
    }

    const userIdStr = userId.toString();
    const isMember = (group.members || []).some(
      (m) => ((m.user?._id || m.user || m).toString()) === userIdStr
    );
    if (!isMember) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Only group members can access group keys.", [], ERROR_CODES.GROUP_004);
    }

    const myKeys = (group.groupKeys || [])
      .filter((k) => k.userId && k.userId.toString() === userIdStr)
      .map((k) => ({
        userId: k.userId.toString(),
        encryptedKey: k.encryptedKey,
        iv: k.iv,
        version: k.version,
        wrappedBy: k.wrappedBy ? k.wrappedBy.toString() : null,
        createdAt: k.createdAt,
      }));

    return {
      groupId: group._id.toString(),
      isEncrypted: Boolean(group.isEncrypted),
      currentKeyVersion: group.currentKeyVersion || 1,
      keys: myKeys,
    };
  },

  saveGroupKeys: async (groupId, actorId, { keyVersion, keys }) => {
    const Group = require("../models/Group");
    const group = await Group.findById(groupId);
    if (!group || group.isDeleted) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.GROUP_001);
    }

    const memberIds = new Set(
      (group.members || []).map((m) => (m.user?._id || m.user || m).toString())
    );
    if (!AccessControl.canManageGroup(group, actorId)) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Only group admins or the creator can publish group keys.", [], ERROR_CODES.GROUP_009);
    }

    const existing = Array.isArray(group.groupKeys) ? group.groupKeys : [];
    const targetUserIds = new Set(keys.map((k) => k.userId.toString()));

    // Keep historical versions; replace entries only for (userId, keyVersion) being updated
    const retained = existing.filter(
      (entry) => !(entry.version === keyVersion && targetUserIds.has(entry.userId.toString()))
    );

    const additions = keys
      .filter((k) => memberIds.has(k.userId.toString()))
      .map((k) => ({
        userId: k.userId,
        encryptedKey: k.encryptedKey,
        iv: k.iv,
        version: keyVersion,
        wrappedBy: actorId,
        createdAt: new Date(),
      }));

    group.groupKeys = [...retained, ...additions];
    group.isEncrypted = true;
    if (keyVersion >= (group.currentKeyVersion || 1)) {
      group.currentKeyVersion = keyVersion;
    }

    await group.save();
    await CacheService.invalidateGroupDetailsCache(group._id);

    return {
      groupId: group._id.toString(),
      isEncrypted: true,
      currentKeyVersion: group.currentKeyVersion,
      savedCount: additions.length,
    };
  },

  // ==========================================
  // 🔥 Socket Handler Compatibility Aliases
  // ==========================================
  
  // Catches the exact function name called by groupHandler.js
  requestToJoinGroup: async (payload) => {
    return await GroupService.requestJoin(payload);
  },

  // Routes the generic socket payload to the specific role-based security methods
  updateGroupMember: async (payload) => {
    const { groupId, actionBy, targetUserId, action } = payload;
    
    if (action === "kick") return await GroupService.removeMember(groupId, actionBy, targetUserId);
    if (action === "promote") return await GroupService.promoteAdmin(groupId, actionBy, targetUserId);
    if (action === "demote") return await GroupService.demoteAdmin(groupId, actionBy, targetUserId);
    
    throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.INVALID_SOCKET_ACTION, [], ERROR_CODES.SYS_000);
  }
};

module.exports = GroupService;