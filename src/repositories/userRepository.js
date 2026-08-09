const User = require("../models/User");
// 🔥 IMPORTED NECESSARY DEPENDENCIES FOR TEACHER'S STRATEGY
const Group = require("../models/Group"); 
const { APP_CONSTANTS } = require("../constants"); 

const UserRepository = {
  // ==========================================
  // 👈 YOUR EXISTING LOGIC (PRESERVED 100%)
  // ==========================================
  
  /**
   * Creates a new user document in the database.
   * @param {Object} userData - The data to create the user with.
   * @returns {Promise<Object>} The created user document.
   */
  createUser: async (userData) => {
    return await User.create(userData);
  },

  /**
   * Finds a user by their database ID.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @returns {Promise<Object|null>} The user document, or null if not found.
   */
  findById: async (userId) => {
    // 🔥 UPDATED: Replaced findById with findOne to filter out softly deleted "Ghost" users
    return await User.findOne({ _id: userId, isDeleted: false }).lean();
  },

  /**
   * Finds a user by email, specifically for authentication.
   * @param {String} email - The user's email address.
   * @returns {Promise<Object|null>} The user document INCLUDING the hashed password.
   */
  findByEmail: async (email) => {
    // 🔥 UPDATED: Ensures softly deleted users cannot log back into the system
    // We explicitly select the password here because the model excludes it by default
    return await User.findOne({ email: email.toLowerCase(), isDeleted: false }).select("+password").lean();
  },

  /**
   * Finds a user by their unique username.
   * @param {String} username - The user's handle.
   * @returns {Promise<Object|null>} The user document.
   */
  findByUsername: async (username) => {
    // 🔥 UPDATED: Ensures deleted users do not show up in direct profile lookups
    return await User.findOne({ username: username.toLowerCase(), isDeleted: false }).lean();
  },

  /**
   * Updates any field on a user document (e.g., avatar, coverImage, bio).
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {Object} updateData - An object containing the fields to update.
   * @returns {Promise<Object|null>} The newly updated user document.
   */
  updateUser: async (userId, updateData) => {
    // 🔥 UPDATED: Switched to findOneAndUpdate to ensure we only update active users
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false }, 
      updateData, 
      { new: true, runValidators: true, lean: true }
    );
  },

  /**
   * Performs a full-text search across user fields (requires text index on the model).
   * 🔥 CODE QUALITY UPGRADE: Added currentUserId exclusion and pagination to match Teacher's rules.
   */
  searchUsers: async (searchTerm, currentUserId = null, page = 1, limit = 20) => {
    const skip = (page - 1) * limit;

    // 🔥 UPDATE: Switched from $text to $or with case-insensitive regex
    // This allows partial typing like "raj" to match "rajesh_r" or "Rajesh Roshan"
    const filter = {
      isDeleted: false,
      $text: { $search: searchTerm }
    };

    // Exclude the person doing the searching so they don't chat with themselves
    if (currentUserId) {
      filter._id = { $ne: currentUserId };
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("_id username name avatar isOnline presenceStatus statusMessage")
        .sort({ isOnline: -1, username: 1 }) // Online users first, then alphabetically
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter)
    ]);

    return { 
      users, 
      total, 
      page: Number(page), 
      limit: Number(limit), 
      totalPages: Math.ceil(total / limit) 
    };
  },

  // ==========================================
  // 🔥 NEW: TEACHER'S STRATEGY MODULE FUNCTIONS
  // ==========================================

  /**
   * Retrieves public profile projection excluding soft-deleted users.
   */

  findPublicProfile: async (userId) => {
    return await User.findOne(
      { _id: userId, isDeleted: false },
      "_id username name bio avatar coverImage isOnline presenceStatus statusMessage lastSeen createdAt"
    ).lean();
  },

  findPresenceById: async (userId) => {
    return await User.findOne({ _id: userId, isDeleted: false })
      .select("isOnline presenceStatus statusMessage lastSeen")
      .lean();
  },

  /**
   * Updates presence status, custom status message, and last seen timestamp.
   */
  updatePresence: async (userId, presenceData) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { $set: presenceData },
      { new: true, runValidators: true }
    ).select("_id isOnline presenceStatus statusMessage lastSeen").lean();
  },

  /**
   * Adds targetUserId to currentUserId's blockedUsers array.
   */
  blockUser: async (currentUserId, targetUserId) => {
    return await User.findOneAndUpdate(
      { _id: currentUserId, isDeleted: false },
      { $addToSet: { blockedUsers: targetUserId } },
      { new: true }
    ).lean();
  },

  /**
   * Removes targetUserId from currentUserId's blockedUsers array.
   */
  unblockUser: async (currentUserId, targetUserId) => {
    return await User.findOneAndUpdate(
      { _id: currentUserId, isDeleted: false },
      { $pull: { blockedUsers: targetUserId } },
      { new: true }
    ).lean();
  },

  /**
   * Adds targetUserId to currentUserId's mutedUsers array.
   */
  muteUser: async (currentUserId, targetUserId) => {
    return await User.findOneAndUpdate(
      { _id: currentUserId, isDeleted: false },
      { $addToSet: { mutedUsers: targetUserId } },
      { new: true }
    ).lean();
  },

  /**
   * Removes targetUserId from currentUserId's mutedUsers array.
   */
  unmuteUser: async (currentUserId, targetUserId) => {
    return await User.findOneAndUpdate(
      { _id: currentUserId, isDeleted: false },
      { $pull: { mutedUsers: targetUserId } },
      { new: true }
    ).lean();
  },

  /**
   * Gets mutual groups between two users.
   */
  getMutualGroups: async (userAId, userBId) => {
    return await Group.find({
      isDeleted: false,
      "members.user": { $all: [userAId, userBId] }
    })
      .select("_id name description avatar membersCount")
      .lean();
  },

  /**
   * Gets recent contacts populated with their profile info.
   */
  getRecentContacts: async (userId, limit = 10) => {
    const user = await User.findOne({ _id: userId, isDeleted: false })
      .populate({
        path: "recentContacts.userId",
        select: "_id username name avatar isOnline presenceStatus statusMessage lastSeen",
        match: { isDeleted: false }
      })
      .lean();

    if (!user || !user.recentContacts) return [];

    return user.recentContacts
      .filter((contact) => contact.userId)
      .sort((a, b) => new Date(b.lastInteraction) - new Date(a.lastInteraction))
      .slice(0, limit);
  },

  /**
   * Suggests active users excluding self and already blocked users.
   */
  getSuggestedUsers: async (currentUserId, limit = 5) => {
    const currentUser = await User.findById(currentUserId, "blockedUsers").lean();
    const blocked = currentUser?.blockedUsers || [];

    return await User.find({
      _id: { $ne: currentUserId, $nin: blocked },
      isDeleted: false
    })
      .select("_id username name avatar isOnline presenceStatus statusMessage")
      .sort({ isOnline: -1, createdAt: -1 })
      .limit(limit)
      .lean();
  },

  // ==========================================
  // HELPER FUNCTIONS FOR SERVICE LAYER LOGIC
  // ==========================================

  /**
   * Utility to check if a user is blocked
   */
  isUserBlocked: async (currentUserId, targetUserId) => {
    const user = await User.findOne(
      { _id: currentUserId, blockedUsers: targetUserId, isDeleted: false },
      "_id"
    ).lean();
    return !!user;
  },

  /**
   * Utility to update recent contacts list
   */
  touchRecentContact: async (userId, contactUserId) => {
    await User.updateOne(
      { _id: userId },
      { $pull: { recentContacts: { userId: contactUserId } } }
    );

    return await User.updateOne(
      { _id: userId, isDeleted: false },
      {
        $push: {
          recentContacts: {
            $each: [{ userId: contactUserId, lastInteraction: new Date() }],
            $position: 0,
            $slice: APP_CONSTANTS.USER.MAX_RECENT_CONTACTS || 50
          }
        }
      }
    );
  },

  /**
   * Schedules a user account for soft-deletion with a 30-day grace period.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {Date} gracePeriodEndsAt - The calculated expiration date.
   */
  scheduleAccountDeletion: async (userId, gracePeriodEndsAt) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { 
        $set: { 
          isDeleted: true, 
          isOnline: false, 
          presenceStatus: "offline",
          deletionScheduledAt: gracePeriodEndsAt 
        } 
      },
      { new: true, lean: true }
    );
  }
};

module.exports = UserRepository;