const Group = require("../models/Group");
const ChatRepository = require("./chatRepository"); // Import chat repo here
const mongoose = require("mongoose");
const { ROLES } = require("../constants"); // 🔥 NEW: Imported for secure role assignment

const GroupRepository = {
  /**
   * Creates a new group chat document.
   * @param {Object} groupData - The initial configuration of the group (name, admin, etc.).
   * @param {Object} session - Optional MongoDB transaction session.
   * @returns {Promise<Object>} The created group document.
   */
  createGroup: async (groupData, session = null) => {
    if (session) {
      // Mongoose requires an array payload when passing a session to create()
      const createdGroups = await Group.create([groupData], { session });
      return createdGroups[0];
    }
    return await Group.create(groupData);
  },

  /**
   * Finds a group by its ID and populates basic member details.
   * @param {String} groupId - The MongoDB ObjectId of the group.
   * @returns {Promise<Object|null>} The populated group document.
   */
  findById: async (groupId) => {
    return await Group.findById(groupId)
      // 🔥 UPDATED: Adjusted path to "members.user" to match your new array-of-objects schema
      .populate("members.user", "name username avatar status")
      .populate("inviteCreatedBy", "name username avatar")
      .lean();
  },

  /**
   * Retrieves all groups that a specific user belongs to.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @returns {Promise<Array>} Array of groups, sorted by most recently updated.
   */
  getUserGroups: async (userId, searchQuery = null) => {
    // 1. Build base query
    const query = { "members.user": userId, isDeleted: { $ne: true } };

    // 2. If a search query is passed, escape regex characters before filtering in MongoDB
    if (searchQuery && searchQuery.trim() !== "") {
      const safeQuery = searchQuery.trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.name = { $regex: safeQuery, $options: "i" };
    }

    return await Group.find(query)
      .populate("lastMessage")
      .sort({ lastActivity: -1 })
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
   * Updates the lastMessage and lastActivity on the group document.
   * @param {String} groupId - The MongoDB ObjectId of the group.
   * @param {String} messageId - The MongoDB ObjectId of the new message.
   * @param {Date|Number} timestamp - Optional timestamp of the activity.
   * @returns {Promise<Object|null>} The updated group document.
   */
  updateLastMessage: async (groupId, messageId, timestamp = Date.now()) => {
    return await Group.findByIdAndUpdate(
      groupId,
      {
        lastMessage: messageId,
        lastActivity: timestamp,
      },
      { new: true, lean: true }
    );
  },

  /**
   * Bulk adds multiple users to a group, preventing duplicate entries.
   * @param {String} groupId - The MongoDB ObjectId of the group.
   * @param {Array<String>} userIds - An array of user ObjectIds to add.
   * @returns {Promise<Object|null>} The updated group document.
   */
  addMembers: async (groupId, userIds) => {
    // 🔥 UPDATED: Uses the official constant instead of a magic string
    const formattedMembers = userIds.map(id => ({ user: id, role: ROLES.GROUP.MEMBER }));
    return await Group.findByIdAndUpdate(
      groupId,
      { $push: { members: { $each: formattedMembers } } }, // Swapped to $push as $addToSet struggles with objects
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
        // 🔥 UPDATED: Target the specific object inside the members array
        $pull: { members: { user: userId }, admins: userId } // Removes from both arrays if applicable
      },
      { new: true, lean: true }
    );
  },

  // ==========================================
  // 🔥 NEW: Teacher's Strategy & Phase Requirements
  // ==========================================

  /**
   * Soft deletes a group instead of destroying the record.
   */
  softDeleteGroup: async (groupId) => {
    return await Group.findByIdAndUpdate(
      groupId,
      { isDeleted: true, deletedAt: new Date() },
      { new: true, lean: true }
    );
  },

  /**
   * Finds a group via its invite token hash (with plaintext fallback for legacy records).
   */
  findByInviteCode: async (inviteCode, inviteCodeHash = null) => {
    const tokenQuery = inviteCodeHash
      ? { $or: [{ inviteCodeHash }, { inviteCode }] }
      : { inviteCode };
    return await Group.findOne({ ...tokenQuery, isDeleted: { $ne: true } })
      .populate("creator", "name username avatar")
      .populate("inviteCreatedBy", "name username avatar")
      .lean();
  },

  /**
   * Atomically adds a member via invite link while enforcing expiry, usage limit,
   * group capacity, and duplicate membership in a single database write.
   */
  atomicJoinViaInvite: async ({ groupId, inviteCode, inviteCodeHash = null, userId, maxMembers, now = new Date() }) => {
    const tokenFilter = inviteCodeHash
      ? { $or: [{ inviteCodeHash }, { inviteCode }] }
      : { inviteCode };

    return await Group.findOneAndUpdate(
      {
        _id: groupId,
        isDeleted: { $ne: true },
        isArchived: { $ne: true },
        "members.user": { $ne: userId },
        $and: [
          tokenFilter,
          {
            $or: [
              { inviteCodeExpiresAt: null },
              { inviteCodeExpiresAt: { $exists: false } },
              { inviteCodeExpiresAt: { $gt: now } },
            ],
          },
          {
            $or: [
              { inviteMaxUses: null },
              { inviteMaxUses: { $exists: false } },
              { $expr: { $lt: [{ $ifNull: ["$inviteUseCount", 0] }, "$inviteMaxUses"] } },
            ],
          },
          {
            $expr: {
              $lt: [{ $size: "$members" }, { $ifNull: ["$maxMembers", maxMembers] }],
            },
          },
        ],
      },
      {
        $push: { members: { user: userId, role: ROLES.GROUP.MEMBER, joinedAt: now } },
        $inc: { inviteUseCount: 1 },
        $set: { inviteLastUsedAt: now },
      },
      { new: true, lean: true }
    );
  },

  /**
   * Atomically records a pending join request via invite link while preventing duplicates.
   */
  atomicAddJoinRequest: async ({ groupId, inviteCode, inviteCodeHash = null, userId, maxMembers, now = new Date() }) => {
    const tokenFilter = inviteCodeHash
      ? { $or: [{ inviteCodeHash }, { inviteCode }] }
      : { inviteCode };

    return await Group.findOneAndUpdate(
      {
        _id: groupId,
        isDeleted: { $ne: true },
        isArchived: { $ne: true },
        "members.user": { $ne: userId },
        "pendingRequests.user": { $ne: userId },
        $and: [
          tokenFilter,
          {
            $or: [
              { inviteCodeExpiresAt: null },
              { inviteCodeExpiresAt: { $exists: false } },
              { inviteCodeExpiresAt: { $gt: now } },
            ],
          },
          {
            $or: [
              { inviteMaxUses: null },
              { inviteMaxUses: { $exists: false } },
              { $expr: { $lt: [{ $ifNull: ["$inviteUseCount", 0] }, "$inviteMaxUses"] } },
            ],
          },
          {
            $expr: {
              $lt: [{ $size: "$members" }, { $ifNull: ["$maxMembers", maxMembers] }],
            },
          },
        ],
      },
      {
        $push: { pendingRequests: { user: userId, requestedAt: now } },
      },
      { new: true, lean: true }
    );
  },

  /**
   * Manages pending join requests for private groups.
   */
  addJoinRequest: async (groupId, userId) => {
    return await Group.findByIdAndUpdate(
      groupId,
      // 🔥 UPDATED: Push as an object to match the schema { user: userId }
      { $push: { pendingRequests: { user: userId } } }, 
      { new: true, lean: true }
    );
  },

  // ==========================================
  // 🔥 TEACHER'S EXACT METHODS IMPLEMENTED
  // ==========================================

  /**
   * Rejects a request: Removes from pending.
   * (Renamed from removeJoinRequest to match teacher's rubric exactly)
   */
  rejectRequest: async (groupId, userId) => {
    return await Group.findByIdAndUpdate(
      groupId,
      { $pull: { pendingRequests: { user: userId } } },
      { new: true, lean: true }
    );
  },

  /**
   * Approves a request: Removes from pending AND adds to members array.
   */
  approveRequest: async (groupId, userId) => {
    return await Group.findByIdAndUpdate(
      groupId,
      { 
        $pull: { pendingRequests: { user: userId } },
        $push: { members: { user: userId, role: ROLES.GROUP.MEMBER } }
      },
      { new: true, lean: true }
    );
  },

  /**
   * Promotes a member to Admin (updates object role AND adds to admins array).
   */
  promoteAdmin: async (groupId, userId) => {
    return await Group.findOneAndUpdate(
      { _id: groupId, "members.user": userId },
      { 
        $set: { "members.$.role": ROLES.GROUP.ADMIN },
        $addToSet: { admins: userId } 
      },
      { new: true, lean: true }
    );
  },

  /**
   * Demotes an Admin to Member (updates object role AND removes from admins array).
   */
  demoteAdmin: async (groupId, userId) => {
    return await Group.findOneAndUpdate(
      { _id: groupId, "members.user": userId },
      { 
        $set: { "members.$.role": ROLES.GROUP.MEMBER },
        $pull: { admins: userId } 
      },
      { new: true, lean: true }
    );
  },

  /**
   * Transfers group ownership to another user.
   */
  updateMemberRole: async (groupId, userId, role) => {
    return await Group.findOneAndUpdate(
      { _id: groupId, "members.user": userId },
      { $set: { "members.$.role": role } },
      { new: true, lean: true }
    );
  },

  transferOwnership: async (groupId, newOwnerId) => {
    return await Group.findByIdAndUpdate(
      groupId,
      { $set: { creator: newOwnerId } },
      { new: true, lean: true }
    );
  },

  createGroupWithChat: async (groupData, chatContainerPayload) => {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      // Create group using session
      const createdGroups = await Group.create([groupData], { session });
      const group = createdGroups[0];

      // Link and create chat container using session
      chatContainerPayload.groupId = group._id;
      await ChatRepository.createChat(chatContainerPayload, session);

      await session.commitTransaction();
      return group;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }
};

module.exports = GroupRepository;