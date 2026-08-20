/**
 * Session Module Mappers
 * Transforms raw Mongoose Session documents into clean, sanitized API response payloads.
 */
const SessionMapper = {
  /**
   * Transforms a raw Session document into a standard Session DTO.
   * Flags whether the session belongs to the current active device.
   *
   * @param {Object} session - Session document or lean object.
   * @param {String|null} currentDeviceId - Device ID from current request.
   * @returns {Object|null} Sanitized Session DTO.
   */
  toSessionResponse: (session, currentDeviceId = null) => {
    if (!session) return null;

    const doc = session.toObject ? session.toObject() : session;

    return {
      id: doc._id ? doc._id.toString() : doc.id,
      deviceId: doc.deviceId,
      deviceName: doc.deviceName || "Unknown Device",
      browser: doc.browser || "Unknown Browser",
      os: doc.os || "Unknown OS",
      location: doc.location || "Unknown Location",
      isCurrent: currentDeviceId ? doc.deviceId === currentDeviceId : false,
      lastActiveAt: doc.lastActiveAt || doc.updatedAt || doc.createdAt,
    };
  },

  /**
   * Transforms an array of Session documents into a list of Session DTOs.
   *
   * @param {Array} sessions - Array of session documents.
   * @param {String|null} currentDeviceId - Device ID from current request.
   * @returns {Array} List of sanitized Session DTOs.
   */
  toSessionListResponse: (sessions, currentDeviceId = null) => {
    if (!Array.isArray(sessions)) return [];
    return sessions
      .filter((session) => session && !session.isRevoked)
      .map((session) => SessionMapper.toSessionResponse(session, currentDeviceId))
      .filter(Boolean);
  },

  /**
   * Transforms a Session document into a detailed DTO.
   * Includes security, network info (IP, location), and device trust state.
   *
   * @param {Object} session - Session document or lean object.
   * @param {String|null} currentDeviceId - Device ID from current request.
   * @returns {Object|null} Detailed Session DTO.
   */
  toSessionDetailsResponse: (session, currentDeviceId = null) => {
    if (!session) return null;

    const doc = session.toObject ? session.toObject() : session;

    return {
      id: doc._id ? doc._id.toString() : doc.id,
      userId: doc.userId ? doc.userId.toString() : null,
      deviceId: doc.deviceId,
      deviceName: doc.deviceName || "Unknown Device",
      browser: doc.browser || "Unknown Browser",
      os: doc.os || "Unknown OS",
      location: doc.location || "Unknown Location", // 🔥 Privacy: Expose clean location, hide raw IP
      isTrustedDevice: doc.isTrustedDevice ?? false,
      isCurrent: currentDeviceId ? doc.deviceId === currentDeviceId : false,
      isRevoked: doc.isRevoked ?? false,
      lastActiveAt: doc.lastActiveAt || doc.updatedAt,
      createdAt: doc.createdAt,
      expiresAt: doc.expiresAt,
    };
  },
};

module.exports = SessionMapper;