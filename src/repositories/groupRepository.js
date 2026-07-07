const Group = require("../models/Group");

const GroupRepository = {
  /**
   * Creates a new group chat document.
   * @param {Object} groupData - The initial configuration of the group (name, admin, etc.).
   * @returns {Promise<Object>} The created group document.
   */
  createGroup: async (groupData) => {
    return await Group.create(groupData);
  },

  /**
   * Finds a group by its ID and populates basic member details.
   * @param {String} groupId - The MongoDB ObjectId of the group.
   * @returns {Promise<Object|null>} The populated group document.
   */
  findById: async (groupId) => {
    return await Group.findById(groupId)
      // 🔥 UPDATED: Replaced 'firstName lastName' with 'name username' to match the User model
      .populate("members", "name username avatar status")
      .lean();
  },

  /**
   * Retrieves all groups that a specific user belongs to.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @returns {Promise<Array>} Array of groups, sorted by most recently updated.
   */
  getUserGroups: async (userId) => {
    return await Group.find({ members: userId })
      .populate("lastMessage")
      .sort({ updatedAt: -1 })
      .lean();
  },

  /**
   * Updates any field on a group document (e.g., name, description, avatar).
   * @param {String} groupId - The MongoDB ObjectId of the group.
   * @param {Object} updateData - An object containing the fields to update.
   * @returns {Promise<Object|null>} The newly updated group document.
   */
  updateGroup: async (groupId, updateData) => {
    return await Group.findByIdAndUpdate(groupId, updateData, { new: true, lean: true });
  },

  /**
   * Bulk adds multiple users to a group, preventing duplicate entries.
   * @param {String} groupId - The MongoDB ObjectId of the group.
   * @param {Array<String>} userIds - An array of user ObjectIds to add.
   * @returns {Promise<Object|null>} The updated group document.
   */
  addMembers: async (groupId, userIds) => {
    return await Group.findByIdAndUpdate(
      groupId,
      { $addToSet: { members: { $each: userIds } } }, // $addToSet prevents duplicates
      { new: true, lean: true }
    );
  },

  /**
   * Removes a user from a group completely (from both members and admins arrays).
   * @param {String} groupId - The MongoDB ObjectId of the group.
   * @param {String} userId - The MongoDB ObjectId of the user to remove.
   * @returns {Promise<Object|null>} The updated group document.
   */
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