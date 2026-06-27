const Group = require("../models/Group");

const GroupRepository = {
  createGroup: async (groupData) => {
    return await Group.create(groupData);
  },

  findById: async (groupId) => {
    return await Group.findById(groupId)
      .populate("members", "firstName lastName avatar status")
      .lean();
  },

  getUserGroups: async (userId) => {
    return await Group.find({ members: userId })
      .populate("lastMessage")
      .sort({ updatedAt: -1 })
      .lean();
  },

  updateGroup: async (groupId, updateData) => {
    return await Group.findByIdAndUpdate(groupId, updateData, { new: true, lean: true });
  },

  addMembers: async (groupId, userIds) => {
    return await Group.findByIdAndUpdate(
      groupId,
      { $addToSet: { members: { $each: userIds } } }, // $addToSet prevents duplicates
      { new: true, lean: true }
    );
  },

  removeMember: async (groupId, userId) => {
    return await Group.findByIdAndUpdate(
      groupId,
      { 
        $pull: { members: userId, admins: userId } // Removes from both arrays if applicable
      },
      { new: true, lean: true }
    );
  }
};

module.exports = GroupRepository;