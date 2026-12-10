const User = require("../models/User");
const Settings = require("../models/Settings");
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
    return await User.findOne({ email: email.toLowerCase(), isDeleted: false }).select("+password");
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
   * 🔥 NEW: Finds a user by EITHER email or username for dual-login support.
   */
  findByEmailOrUsername: async (identifier) => {
    return await User.findOne({
      $or: [{ email: identifier }, { username: identifier }],
      isDeleted: false
    }).select("+password");
  },

  /**
   * Dedicated lookup for login and account restoration.
   * Finds active users OR soft-deleted users still within their 30-day grace period.
   * Explicitly selects +password for authentication and is non-lean for instance methods.
   * @param {String} identifier - Email or username
   * @returns {Promise<Object|null>}
   */
  findForLogin: async (identifier) => {
    const cleanIdentifier = identifier.trim().toLowerCase();
    const now = new Date();

    return await User.findOne({
      $and: [
        {
          $or: [
            { email: cleanIdentifier },
            { username: cleanIdentifier }
          ]
        },
        {
          $or: [
            { isDeleted: false },
            { isDeleted: true, deletionScheduledAt: { $gt: now } }
          ]
        }
      ]
    }).select("+password");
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
  searchUsers: async (
    searchTerm,
    currentUserId = null,
    page = APP_CONSTANTS.DEFAULT_PAGE,
    limit = 10
  ) => {
    const cappedLimit = Math.min(Math.max(Number(limit) || 10, 1), 10);
    const skip = (page - 1) * cappedLimit;
    const rawTerm = String(searchTerm || "").trim();
    if (!rawTerm) {
      return { users: [], total: 0, page: Number(page), limit: Number(limit), totalPages: 0 };
    }

    const escapeRegex = (val) => val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const isAtHandle = rawTerm.startsWith("@");
    const isExactEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawTerm);

    let currentUserBlocked = [];
    let currentUserContacts = [];
    if (currentUserId) {
      const me = await User.findById(currentUserId, "blockedUsers contacts").lean();
      currentUserBlocked = me?.blockedUsers || [];
      currentUserContacts = me?.contacts || [];
    }

    const baseFilter = {
      isDeleted: false,
      isActive: { $ne: false },
      ...(currentUserId ? { _id: { $ne: currentUserId, $nin: currentUserBlocked }, blockedUsers: { $ne: currentUserId } } : {}),
    };

    let filter;
    if (isAtHandle) {
      const cleanHandle = rawTerm.slice(1).trim();
      if (!cleanHandle) {
        return { users: [], total: 0, page: Number(page), limit: Number(limit), totalPages: 0 };
      }
      const exactUsernameRegex = new RegExp(`^${escapeRegex(cleanHandle)}$`, "i");
      filter = { ...baseFilter, username: exactUsernameRegex };
    } else if (isExactEmail) {
      filter = { ...baseFilter, email: rawTerm.toLowerCase() };
    } else {
      // Require >= 3 chars for partial discovery; only match saved contacts or opted-in discoverable users
      if (rawTerm.length < 3) {
        return { users: [], total: 0, page: Number(page), limit: Number(limit), totalPages: 0 };
      }
      const discoverableDocs = await Settings.find(
        { "privacy.discoverableInSearch": true },
        "userId"
      ).lean();
      const discoverableIds = discoverableDocs.map((s) => s.userId);
      const allowedIds = [...new Set([...currentUserContacts, ...discoverableIds])];
      if (allowedIds.length === 0) {
        return { users: [], total: 0, page: Number(page), limit: Number(limit), totalPages: 0 };
      }

      const searchRegex = new RegExp(escapeRegex(rawTerm), "i");
      filter = {
        ...baseFilter,
        _id: {
          $in: allowedIds,
          ...(currentUserId ? { $ne: currentUserId, $nin: currentUserBlocked } : {}),
        },
        $or: [{ name: searchRegex }, { username: searchRegex }],
      };
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("_id username name avatar isOnline presenceStatus statusMessage")
        .sort({ isOnline: -1, name: 1 })
        .skip(skip)
        .limit(cappedLimit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return {
      users,
      total,
      page: Number(page),
      limit: cappedLimit,
      totalPages: Math.ceil(total / cappedLimit),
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
      {
        $addToSet: { blockedUsers: targetUserId },
        $pull: { contacts: targetUserId },
      },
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
   * Counts mutual groups between two users.
   */
  countMutualGroups: async (userAId, userBId) => {
    return await Group.countDocuments({
      isDeleted: false,
      "members.user": { $all: [userAId, userBId] }
    });
  },

  /**
   * Gets mutual groups between two users with pagination.
   */
  getMutualGroups: async (userAId, userBId, page = 1, limit = APP_CONSTANTS.USER.DIRECTORY_PAGE_LIMIT) => {
    const pageNum = Math.max(parseInt(page, 10) || APP_CONSTANTS.DEFAULT_PAGE, 1);
    const limitNum = Math.min(
      Math.max(parseInt(limit, 10) || APP_CONSTANTS.USER.DIRECTORY_PAGE_LIMIT, 1),
      APP_CONSTANTS.USER.MAX_MUTUAL_GROUPS_LIMIT || 50
    );
    const skip = (pageNum - 1) * limitNum;

    const query = {
      isDeleted: false,
      "members.user": { $all: [userAId, userBId] }
    };

    const [groups, total] = await Promise.all([
      Group.find(query)
        .select("_id name description avatar membersCount")
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Group.countDocuments(query)
    ]);

    return {
      groups,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum)
    };
  },

  /**
   * Gets recent contacts populated with their profile info.
   */
  getRecentContacts: async (userId, limit = APP_CONSTANTS.USER.DEFAULT_RECENT_CONTACTS_LIMIT) => {
    const user = await User.findOne({ _id: userId, isDeleted: false })
      .populate({
        path: "recentContacts.userId",
        select: "_id username name avatar isOnline presenceStatus statusMessage lastSeen blockedUsers",
        match: { isDeleted: false, blockedUsers: { $ne: userId } }
      })
      .lean();

    if (!user || !user.recentContacts) return [];
    const blockedSet = new Set((user.blockedUsers || []).map((id) => id.toString()));

    return user.recentContacts
      .filter((contact) => contact.userId && !blockedSet.has(contact.userId._id.toString()))
      .sort((a, b) => new Date(b.lastInteraction) - new Date(a.lastInteraction))
      .slice(0, limit);
  },

  /**
   * Privacy-first: global directory suggestions are disabled to prevent exposing all registered users.
   */
  getSuggestedUsers: async () => {
    return [];
  },

  /**
   * Saved Contacts CRUD (No phone numbers)
   */
  getContacts: async (userId, page = 1, limit = 50) => {
    const skip = (page - 1) * limit;
    const user = await User.findOne({ _id: userId, isDeleted: false })
      .populate({
        path: "contacts",
        select: "_id username name avatar isOnline presenceStatus statusMessage lastSeen",
        match: { isDeleted: false, blockedUsers: { $ne: userId } },
      })
      .lean();

    const blockedSet = new Set((user?.blockedUsers || []).map((id) => id.toString()));
    const validContacts = (user?.contacts || []).filter(
      (c) => c && c._id && !blockedSet.has(c._id.toString())
    );
    const total = validContacts.length;
    const paginated = validContacts.slice(skip, skip + limit);

    return {
      contacts: paginated,
      total,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(total / limit),
    };
  },

  addContact: async (userId, targetUserId) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { $addToSet: { contacts: targetUserId } },
      { new: true, lean: true }
    );
  },

  removeContact: async (userId, targetUserId) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { $pull: { contacts: targetUserId } },
      { new: true, lean: true }
    );
  },

  isContact: async (ownerId, targetUserId) => {
    const found = await User.exists({
      _id: ownerId,
      contacts: targetUserId,
      isDeleted: false,
    });
    return Boolean(found);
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
          presenceStatus: APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE,
          deletionScheduledAt: gracePeriodEndsAt 
        } 
      },
      { new: true, lean: true }
    );
  },

  /**
   * Restores a soft-deleted user account during login within the grace period.
   * @param {String} userId - MongoDB ObjectId of the user.
   * @returns {Promise<Object|null>}
   */
  restoreAccount: async (userId) => {
    return await User.findOneAndUpdate(
      { _id: userId },
      {
        $set: {
          isDeleted: false,
          deletionScheduledAt: null,
          status: "active"
        }
      },
      { new: true }
    );
  },

  /**
   * 🔥 Syncs trusted device to User document (prevents duplicate entries)
   */
  addTrustedDevice: async (userId, deviceId, deviceName = "") => {
    // 1. Remove existing entry if present to avoid duplicates
    await User.updateOne(
      { _id: userId },
      { $pull: { trustedDevices: { deviceId } } }
    );

    // 2. Add fresh trusted device entry with timestamp
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      {
        $push: {
          trustedDevices: {
            deviceId,
            deviceName,
            trustedAt: new Date()
          }
        }
      },
      { new: true, lean: true }
    );
  },

  /**
   * 🔥 Removes a trusted device from User document
   */
  removeTrustedDevice: async (userId, deviceId) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { $pull: { trustedDevices: { deviceId } } },
      { new: true, lean: true }
    );
  },

  // ==========================================
  // 🔥 RE-ENGAGEMENT & 7-DAY INACTIVITY EMAIL HELPERS
  // ==========================================

  /**
   * Finds candidate users inactive for >= inactivityCutoffDate who are eligible for digest scan.
   * Enforces Rules 1, 4, 5, and account safety.
   * @param {Date} inactivityCutoffDate - (e.g. Date.now() - 7 days)
   * @param {Number} [limit=100] - Batch size to prevent memory spikes
   */
  findInactiveCandidates: async (
    inactivityCutoffDate,
    limit = APP_CONSTANTS.NOTIFICATION.RE_ENGAGEMENT.CANDIDATE_BATCH_LIMIT
  ) => {
    return await User.find({
      isDeleted: false,
      deletionScheduledAt: null,
      isActive: true,
      isEmailVerified: true,
      lastSeen: { $ne: null, $lte: inactivityCutoffDate }
    })
      .select("_id name username email lastSeen lastReEngagementEmailSentAt reEngagementEmailCount reEngagementCountResetAt")
      .limit(limit);
  },

  /**
   * Atomically records that a re-engagement email was sent.
   * Increments email count and sets 30-day reset window if not already set (Rule 11).
   * @param {String} userId - User ObjectId
   * @param {Date} sentAt - Timestamp when the email was queued/sent
   */
  updateReEngagementSentState: async (userId, sentAt = new Date()) => {
    const thirtyDaysFromNow = new Date(
      sentAt.getTime() + (APP_CONSTANTS.NOTIFICATION.RE_ENGAGEMENT.ROLLING_WINDOW_DAYS * 24 * 60 * 60 * 1000)
    );

    // Uses an update pipeline to conditionally initialize reEngagementCountResetAt if missing/null
    return await User.findOneAndUpdate(
      { _id: userId },
      [
        {
          $set: {
            lastReEngagementEmailSentAt: sentAt,
            reEngagementEmailCount: { $add: [{ $ifNull: ["$reEngagementEmailCount", 0] }, 1] },
            reEngagementCountResetAt: {
              $cond: {
                if: { $ifNull: ["$reEngagementCountResetAt", false] },
                then: "$reEngagementCountResetAt",
                else: thirtyDaysFromNow
              }
            }
          }
        }
      ],
      { new: true }
    );
  },

  /**
   * Resets re-engagement counter when the user logs back in or 30-day window expires (Rule 10 & 11).
   * @param {String} userId - User ObjectId
   */
  resetReEngagementCycle: async (userId) => {
    return await User.updateOne(
      { _id: userId },
      {
        $set: {
          reEngagementEmailCount: 0,
          reEngagementCountResetAt: null
        }
      }
    );
  }
};

module.exports = UserRepository;