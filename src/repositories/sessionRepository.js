const Session = require("../models/Session");
const { APP_CONSTANTS } = require("../constants");

const SessionRepository = {
  /**
   * Inserts a new session document into the database.
   * @param {Object} sessionData - Session fields to insert.
   * @returns {Promise<Object>} Created session document.
   */
  createSession: async (sessionData) => {
    return await Session.findOneAndUpdate(
      { userId: sessionData.userId, deviceId: sessionData.deviceId },
      { $set: { ...sessionData, isRevoked: false } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
  },

  /**
   * Finds a single session document by its database ID.
   * @param {String} sessionId - The MongoDB ObjectId of the session.
   * @returns {Promise<Object|null>} Session document or null.
   */
  findSessionById: async (sessionId) => {
    return await Session.findById(sessionId).lean();
  },

  /**
   * Finds an active session by matching its hashed refresh token.
   * Explicitly selects refreshTokenHash since it is excluded by default.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {String} refreshTokenHash - Hashed refresh token string.
   * @returns {Promise<Object|null>} Session document or null.
   */
  findSessionByToken: async (userId, refreshTokenHash) => {
    return await Session.findOne({
      userId,
      refreshTokenHash,
      isRevoked: false,
    })
      .select("+refreshTokenHash")
      .lean();
  },

  /**
   * Finds all active, non-expired sessions belonging to a user.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @returns {Promise<Array>} Array of active session documents.
   */
  findUserSessions: async (userId) => {
    return await Session.find({
      userId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    })
      .sort({ lastActiveAt: -1 })
      .lean();
  },

  /**
   * Finds the active session for a specific user and device combination.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {String} deviceId - Unique device identifier string.
   * @returns {Promise<Object|null>} Current device session document or null.
   */
  findCurrentSession: async (userId, deviceId) => {
    return await Session.findOne({
      userId,
      deviceId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    }).lean();
  },

  /**
   * Updates arbitrary fields on a single session document.
   * @param {String} sessionId - The MongoDB ObjectId of the session.
   * @param {Object} updateData - Fields to update.
   * @returns {Promise<Object|null>} Updated session document.
   */
  updateSession: async (sessionId, updateData) => {
    return await Session.findByIdAndUpdate(
      sessionId,
      { $set: updateData },
      { new: true, runValidators: true, lean: true }
    );
  },

  /**
   * Updates the last active timestamp and optionally IP address.
   * @param {String} sessionId - The MongoDB ObjectId of the session.
   * @param {String|null} ipAddress - Client IP address.
   * @returns {Promise<Object|null>} Updated session document.
   */
  updateLastActivity: async (sessionId, ipAddress = null, userAgent = null) => {
    const THROTTLE_MINUTES = 5;
    const threshold = new Date(Date.now() - THROTTLE_MINUTES * 60 * 1000);

    const updateData = { lastActiveAt: new Date() };
    if (ipAddress) updateData.ipAddress = ipAddress;
    if (userAgent) updateData.userAgent = userAgent; // 🔥 Stores raw UA in userAgent field

    return await Session.findOneAndUpdate(
      {
        _id: sessionId,
        $or: [
          { lastActiveAt: { $lt: threshold } },
          { lastActiveAt: null },
          { lastActiveAt: { $exists: false } }
        ]
      },
      { $set: updateData },
      { new: true, lean: true }
    );
  },

  /**
   * Revokes or deletes a single session by ID.
   * @param {String} sessionId - The MongoDB ObjectId of the session.
   * @returns {Promise<Object|null>} Updated session document.
   */
  deleteSession: async (sessionId) => {
    return await Session.findByIdAndUpdate(
      sessionId,
      { $set: { isRevoked: true } },
      { new: true, lean: true }
    );
  },

  /**
   * Revokes or deletes multiple sessions matching a filter condition.
   * @param {Object} filter - Query filter object.
   * @returns {Promise<Object>} MongoDB update result.
   */
  deleteManySessions: async (filter) => {
    return await Session.updateMany(filter, { $set: { isRevoked: true } });
  },

  /**
   * Deletes/revokes all active sessions for a user EXCEPT the current device session.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {String} currentDeviceId - Device ID to exclude from revocation.
   * @returns {Promise<Object>} MongoDB update result.
   */
  deleteOtherSessions: async (userId, currentDeviceId) => {
    return await Session.updateMany(
      { userId, deviceId: { $ne: currentDeviceId }, isRevoked: false },
      { $set: { isRevoked: true } }
    );
  },

  /**
   * Revokes all active sessions belonging to a user.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @returns {Promise<Object>} MongoDB update result.
   */
  deleteAllSessions: async (userId) => {
    return await Session.updateMany(
      { userId, isRevoked: false },
      { $set: { isRevoked: true } }
    );
  },

  /**
   * Counts total active, non-expired device sessions for a user.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @returns {Promise<Number>} Count of active devices.
   */
  countActiveSessions: async (userId) => {
    return await Session.countDocuments({
      userId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });
  },

  /**
   * Finds the least recently active session for eviction when session limit is reached.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {String|null} excludeDeviceId - Optional device ID to exclude.
   * @returns {Promise<Object|null>} Oldest session document or null.
   */
  findOldestSession: async (userId, excludeDeviceId = null) => {
    const query = {
      userId,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    };
    if (excludeDeviceId) {
      query.deviceId = { $ne: excludeDeviceId };
    }

    return await Session.findOne(query)
      .sort({ lastActiveAt: 1, createdAt: 1 })
      .lean();
  },

  /**
   * Helper function: Revokes an entire token family when reuse/theft is detected.
   * @param {String} tokenFamily - Token family UUID string.
   * @returns {Promise<Object|null>} MongoDB update result.
   */
  revokeTokenFamily: async (tokenFamily) => {
    if (!tokenFamily) return null;
    return await Session.updateMany(
      { tokenFamily, isRevoked: false },
      { $set: { isRevoked: true } }
    );
  },

  /**
   * Fetches paginated session history (active, revoked, and expired) for a user.
   * @param {String} userId - The MongoDB ObjectId of the user.
   * @param {Number} skip - Number of documents to skip.
   * @param {Number} limit - Number of documents to retrieve.
   * @returns {Promise<Object>} Sessions array and total count.
   */
  findSessionHistory: async (userId, skip = 0, limit = APP_CONSTANTS.SESSION.HISTORY_PAGE_LIMIT) => {
    const [sessions, total] = await Promise.all([
      Session.find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Session.countDocuments({ userId }),
    ]);

    return { sessions, total };
  },
};

module.exports = SessionRepository;