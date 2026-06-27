const GroupRepository = require("../repositories/groupRepository");
const AccessControl = require("../permissions/accessControl");
const PERMISSIONS = require("../permissions/permissions");

const GroupService = {
  createGroup: async (groupData) => {
    return await GroupRepository.createGroup(groupData);
  },

  removeMember: async (groupId, requesterId, targetUserId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw { statusCode: 404, message: "Group not found" };

    // 1. Is the requester trying to leave on their own? (Always allowed)
    if (requesterId.toString() === targetUserId.toString()) {
      return await GroupRepository.removeMember(groupId, targetUserId);
    }

    // 2. Is the requester trying to kick someone else? Check Permissions!
    const canKick = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.REMOVE_MEMBERS);
    if (!canKick) {
      throw { statusCode: 403, message: "You do not have permission to remove members from this group" };
    }

    // 3. Prevent kicking the Creator
    if (group.creator.toString() === targetUserId.toString()) {
      throw { statusCode: 403, message: "The group creator cannot be removed" };
    }

    return await GroupRepository.removeMember(groupId, targetUserId);
  },

  deleteGroup: async (groupId, requesterId) => {
    const group = await GroupRepository.findById(groupId);
    if (!group) throw { statusCode: 404, message: "Group not found" };

    // Strict Permission Check: Only Creators can delete
    const canDelete = AccessControl.hasGroupPermission(group, requesterId, PERMISSIONS.DELETE_GROUP);
    if (!canDelete) {
      throw { statusCode: 403, message: "Only the group creator can delete this group" };
    }

    // You would typically trigger an event here to delete all associated messages
    // eventBus.emit("group:deleted", groupId);

    // For extreme lean, we might just mark it inactive or delete it entirely
    await GroupRepository.updateGroup(groupId, { isPublic: false, members: [] });
    return true;
  }
};

module.exports = GroupService;