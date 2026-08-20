const SessionRepository = require("../repositories/sessionRepository");
const UserRepository = require("../repositories/userRepository");
const SessionMapper = require("../mappers/sessionMapper");
const SessionDTO = require("../dto/session.dto");

const eventBus = require("../events/eventBus");
const ApiError = require("../utils/ApiError");
const logger = require("../config/loggerConfig");

const { STATUS_CODES, ERROR_CODES, API_MESSAGES, EVENT_CONSTANTS } = require("../constants");

const SessionService = {
  // ==========================================
  // 1. Session Retrieval Methods
  // ==========================================

  /**
   * Fetches all active sessions for a user, highlighting the current device.
   */
  getActiveSessions: async (userId, currentDeviceId) => {
    // 1. Fetch raw active sessions from DB
    const sessions = await SessionRepository.findUserSessions(userId);

    // 2. Map and format data, marking 'isCurrent: true' for the active device
    const mappedSessions = SessionMapper.toSessionListResponse(sessions, currentDeviceId);

    // 3. Return via DTO envelope
    return SessionDTO.buildSessionListResponse(mappedSessions);
  },

  /**
   * Fetches the current session details for the calling device.
   */
  getCurrentSession: async (userId, currentDeviceId) => {
    if (!currentDeviceId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.SESSION_001);
    }

    const session = await SessionRepository.findCurrentSession(userId, currentDeviceId);
    if (!session) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.SESSION_001);
    }

    const mappedSession = SessionMapper.toSessionDetailsResponse(session, currentDeviceId);
    return SessionDTO.buildSessionResponse(mappedSession);
  },

  /**
   * Fetches detailed information for a specific session ID.
   */
  getSessionById: async (userId, sessionId, currentDeviceId) => {
    const cleanParam = SessionDTO.sessionIdParamDto({ sessionId });

    const session = await SessionRepository.findSessionById(cleanParam.sessionId);

    // Verify session exists and belongs to the user requesting it (Prevents IDOR)
    if (!session || session.userId.toString() !== userId.toString() || session.isRevoked) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.SESSION_001);
    }

    const mappedSession = SessionMapper.toSessionDetailsResponse(session, currentDeviceId);
    return SessionDTO.buildSessionDetailsResponse(mappedSession);
  },

  /**
   * Retrieves paginated session audit history (active + revoked sessions).
   */
  getSessionHistory: async (userId, page, limit, currentDeviceId = null) => {
    // 1. Sanitize pagination parameters using DTO
    const cleanPagination = SessionDTO.paginationDto({ page, limit });
    const skip = (cleanPagination.page - 1) * cleanPagination.limit;

    // 2. Fetch history from repository
    const { sessions, total } = await SessionRepository.findSessionHistory(
      userId,
      skip,
      cleanPagination.limit
    );

    // 3. Map documents to detailed DTOs (without leaking token hashes)
    const mappedSessions = sessions.map((session) =>
      SessionMapper.toSessionDetailsResponse(session, currentDeviceId)
    );

    return {
      total,
      page: cleanPagination.page,
      limit: cleanPagination.limit,
      totalPages: Math.ceil(total / cleanPagination.limit),
      sessions: mappedSessions,
    };
  },

  /**
   * Aggregates session analytics and device breakdown (Phase 2/3).
   */
  getSessionStatistics: async (userId) => {
    const sessions = await SessionRepository.findUserSessions(userId);

    const stats = {
      totalSessions: sessions.length,
      activeDevices: 0,
      trustedDevices: 0,
      webDevices: 0,
      mobileDevices: 0,
      desktopDevices: 0,
      otherDevices: 0
    };

    // Mutually exclusive single-pass categorization
    sessions.forEach((session) => {
      if (!session.isRevoked) stats.activeDevices++;
      if (session.isTrustedDevice) stats.trustedDevices++;

      const deviceType = (session.deviceType || "").toLowerCase();
      const os = (session.os || "").toLowerCase();

      // 1. Mobile & Tablet Devices
      if (deviceType === "mobile" || deviceType === "tablet" || /android|ios|iphone|ipad/i.test(os)) {
        stats.mobileDevices++;
      } 
      // 2. Dedicated Desktop Client Apps (Electron / Native)
      else if (session.isDesktopApp || session.clientType === "desktop_app") {
        stats.desktopDevices++;
      } 
      // 3. Web Browsers (Desktop / Laptop Browser Sessions)
      else if (deviceType === "desktop" || (session.browser && session.browser !== "Unknown Browser") || /windows|mac|linux/i.test(os)) {
        stats.webDevices++;
      } 
      // 4. Fallback for unclassified devices
      else {
        stats.otherDevices++;
      }
    });

    return SessionDTO.buildSessionStatisticsResponse(stats);
  },

  // ==========================================
  // 2. Session Revocation (Logouts)
  // ==========================================

  /**
   * Revokes a specific device session (Remote Logout)
   */
  revokeSession: async (userId, sessionId) => {
    const cleanParam = SessionDTO.sessionIdParamDto({ sessionId });

    // 1. Find the session and verify ownership
    const session = await SessionRepository.findSessionById(cleanParam.sessionId);
    if (!session || session.userId.toString() !== userId.toString()) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.SESSION_002);
    }

    // 2. Mark as revoked in DB
    await SessionRepository.deleteSession(cleanParam.sessionId);

    // 3. Emit event so Socket.IO can force-disconnect that exact device in real-time
    eventBus.emit(EVENT_CONSTANTS.SESSION.REVOKED, { 
      userId, 
      sessionId: cleanParam.sessionId, 
      deviceId: session.deviceId 
    });

    return { success: true, message: API_MESSAGES.SESSION_REVOKED };
  },

  /**
   * Logs out all OTHER devices, keeping the current device active.
   */
  revokeOtherSessions: async (userId, currentDeviceId) => {
    if (!currentDeviceId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.DEFAULT_ERROR, [], ERROR_CODES.SESSION_003);
    }

    // 1. Use the secure repository method to wipe everything EXCEPT the current device
    await SessionRepository.deleteOtherSessions(userId, currentDeviceId);

    // 2. Emit event so Socket.IO disconnects all other screens
    eventBus.emit(EVENT_CONSTANTS.SESSION.ALL_OTHERS_REVOKED, { 
      userId, 
      currentDeviceId 
    });

    return { success: true, message: API_MESSAGES.OTHER_SESSIONS_REVOKED };
  },

  /**
   * The "Panic Button" - Logs out absolutely every device immediately.
   */
  revokeAllSessions: async (userId) => {
    // 1. Wipe all sessions
    await SessionRepository.deleteAllSessions(userId);

    // 2. Emit event to disconnect ALL sockets belonging to this user
    eventBus.emit(EVENT_CONSTANTS.SESSION.ALL_REVOKED, { userId });

    return { success: true, message: API_MESSAGES.ALL_SESSIONS_REVOKED };
  },

  // ==========================================
  // 3. Device Management (Phase 2 & Roadmap)
  // ==========================================

  /**
   * Renames a specific device session for easier user identification (e.g. "Work Laptop").
   */
  updateSessionName: async (userId, sessionId, deviceName) => {
    const cleanParam = SessionDTO.sessionIdParamDto({ sessionId });

    const session = await SessionRepository.findSessionById(cleanParam.sessionId);
    if (!session || session.userId.toString() !== userId.toString() || session.isRevoked) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.SESSION_001);
    }

    const updated = await SessionRepository.updateSession(cleanParam.sessionId, { deviceName });
    const mapped = SessionMapper.toSessionDetailsResponse(updated);
    return SessionDTO.buildSessionResponse(mapped);
  },

  /**
   * Marks a session's device as trusted.
   */
  trustDevice: async (userId, sessionId) => {
    const cleanParam = SessionDTO.sessionIdParamDto({ sessionId });

    const session = await SessionRepository.findSessionById(cleanParam.sessionId);
    if (!session || session.userId.toString() !== userId.toString() || session.isRevoked) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.SESSION_001);
    }

    await SessionRepository.updateSession(cleanParam.sessionId, { isTrustedDevice: true });

    // 🔥 Sync to User.trustedDevices hardware registry for 2FA bypass
    await UserRepository.addTrustedDevice(userId, session.deviceId, session.deviceName);

    return { success: true, message: API_MESSAGES.DEVICE_TRUSTED };
  },

  /**
   * Removes trusted status from a session's device.
   */
  untrustDevice: async (userId, sessionId) => {
    const cleanParam = SessionDTO.sessionIdParamDto({ sessionId });

    const session = await SessionRepository.findSessionById(cleanParam.sessionId);
    if (!session || session.userId.toString() !== userId.toString() || session.isRevoked) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.SESSION_001);
    }

    await SessionRepository.updateSession(cleanParam.sessionId, { isTrustedDevice: false });

    // 🔥 Sync removal from User.trustedDevices hardware registry
    await UserRepository.removeTrustedDevice(userId, session.deviceId);

    return { success: true, message: API_MESSAGES.DEVICE_UNTRUSTED };
  },

  // ==========================================
  // 4. Background Maintenance
  // ==========================================

  /**
   * Updates the last active timestamp and request metadata for a session.
   * Called non-blockingly by authMiddleware and socket connections.
   */
  updateSessionActivity: async (sessionId, ipAddress = null, userAgent = null) => {
    try {
      if (!sessionId) return;
      await SessionRepository.updateLastActivity(sessionId, ipAddress, userAgent);
    } catch (error) {
      // Non-critical background task: log warning without interrupting the request
      logger.warn(`⚠️ Failed to update session activity for ID ${sessionId}: ${error.message}`);
    }
  }
};

module.exports = SessionService;