/**
 * User Module Mappers
 * Transforms raw Mongoose User documents into clean, sanitized API response payloads.
 * Prevents sensitive database fields (passwords, internal flags) from leaking to clients.
 */
const { APP_CONSTANTS } = require("../constants");

const UserMapper = {
  /**
   * 🔥 Teacher's Strategy: toUserResponse
   * Formats full profile details for the authenticated user or detailed directory view.
   * Includes relationship arrays, bio, status, and activity dates.
   */
  toUserResponse: (user) => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;
    const nameParts = (doc.name || "").trim().split(" ");
    const derivedFirstName = doc.firstName || nameParts[0] || "";
    const derivedLastName = doc.lastName || nameParts.slice(1).join(" ") || "";

    return {
      id: doc._id ? doc._id.toString() : null,
      username: doc.username || "",
      email: doc.email || "",
      name: doc.name || "",
      firstName: derivedFirstName,
      lastName: derivedLastName,
      bio: doc.bio || "",
      avatar: doc.avatar || "",
      coverImage: doc.coverImage || "",
      role: doc.role || "user",
      isOnline: doc.isOnline ?? false,
      presenceStatus: doc.presenceStatus || doc.status || APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE,
      statusMessage: doc.statusMessage || "",
      lastSeen: doc.lastSeen || null,
      isEmailVerified: doc.isEmailVerified ?? false,
      createdAt: doc.createdAt || null,
      updatedAt: doc.updatedAt || null
    };
  },

  /**
   * 🔥 Teacher's Strategy: toPublicProfile
   * Safe public view returned when another user views a profile (GET /users/:userId).
   * Strips email, verification states, and internal system information for privacy.
   */
  toPublicProfile: (user, stats = {}) => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;

    return {
      id: doc._id ? doc._id.toString() : null,
      username: doc.username || "",
      name: doc.name || "",
      bio: doc.bio || "",
      avatar: doc.avatar || "",
      coverImage: doc.coverImage || "",
      isOnline: doc.isOnline ?? false,
      presenceStatus: doc.presenceStatus || doc.status || APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE,
      statusMessage: doc.statusMessage || "",
      lastSeen: doc.lastSeen || null,
      joinedAt: doc.createdAt || null,
      isContact: Boolean(stats.isContact),
      // Optional user stats (Total chats, groups, mutual groups)
      stats: {
        mutualGroupsCount: stats.mutualGroupsCount ?? 0,
        totalGroupsCount: stats.totalGroupsCount ?? 0
      }
    };
  },

  /**
   * 🔥 Teacher's Strategy: toSearchResult
   * Minimalist payload for search lists, autocomplete, and user discovery (GET /users/search).
   * Lightweight to optimize network payload size over sockets and REST.
   */
  toSearchResult: (user) => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;

    return {
      id: doc._id ? doc._id.toString() : null,
      username: doc.username || "",
      name: doc.name || "",
      avatar: doc.avatar || "",
      isOnline: doc.isOnline ?? false,
      presenceStatus: doc.presenceStatus || doc.status || APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE,
      statusMessage: doc.statusMessage || ""
    };
  },

  /**
   * 🔥 Teacher's Strategy: toPresenceResponse
   * Focused payload for real-time presence checks (GET /users/:userId/presence).
   * Matches the exact return structure specified in Step 3 of your teacher's guide:
   * { "isOnline": true, "presenceStatus": "online", "lastSeen": null }
   */
  toPresenceResponse: (user) => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;

    return {
      userId: doc._id ? doc._id.toString() : null,
      isOnline: doc.isOnline ?? false,
      presenceStatus: doc.presenceStatus || doc.status || APP_CONSTANTS.USER.PRESENCE_STATUS.OFFLINE,
      statusMessage: doc.statusMessage || "",
      lastSeen: doc.lastSeen || null
    };
  },

  /**
   * 🚀 Helper Mapper: Array Transformations
   * Transforms lists of users (e.g., search results, recent contacts, suggestions)
   */
  toSearchListResponse: (users = []) => {
    if (!Array.isArray(users)) return [];
    return users.map((user) => UserMapper.toSearchResult(user)).filter(Boolean);
  },

  toPublicListResponse: (users = []) => {
    if (!Array.isArray(users)) return [];
    return users.map((user) => UserMapper.toPublicProfile(user)).filter(Boolean);
  }
};

module.exports = UserMapper;