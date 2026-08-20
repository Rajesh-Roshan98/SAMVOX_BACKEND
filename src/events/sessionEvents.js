const logger = require("../config/loggerConfig");
const SocketRegistry = require("../socket/socketRegistry");
const { emailQueue } = require("../queues/emailQueue");
const { notificationQueue } = require("../queues/notificationQueue");
const { EVENT_CONSTANTS, JOBS } = require("../constants");

/**
 * Registers all session-related event listeners to the global bus.
 * Handles background tasks like security alerts and socket disconnections.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerSessionEvents = (eventBus) => {

  /**
   * ==========================================
   * 🔥 Phase 1: Core Session Lifecycle
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.SESSION.CREATED, async (payload) => {
    try {
      // payload expects: { userId, sessionId, deviceName, ipAddress, location }

      // Queue push notification for new login detection (if configured)
      if (JOBS.PUSH_NEW_LOGIN) {
        await notificationQueue.add(JOBS.PUSH_NEW_LOGIN, {
          userId: payload.userId,
          deviceName: payload.deviceName,
          ipAddress: payload.ipAddress,
          location: payload.location,
          timestamp: new Date()
        });
      }

      logger.info(`✅ SESSION.CREATED event processed for user: ${payload.userId}, device: ${payload.deviceName}`);
    } catch (error) {
      logger.error(`❌ Error in SESSION.CREATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SESSION.REVOKED, async (payload) => {
    try {
      // payload expects: { userId, sessionId, deviceId }
      if (payload.userId && payload.deviceId) {
        SocketRegistry.disconnectDevice(payload.userId.toString(), payload.deviceId);
      }

      logger.info(`🔴 SESSION.REVOKED event processed for session: ${payload.sessionId}`);
    } catch (error) {
      logger.error(`❌ Error in SESSION.REVOKED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SESSION.ALL_OTHERS_REVOKED, async (payload) => {
    try {
      // payload expects: { userId, currentDeviceId }
      const preservedId = payload.currentDeviceId || payload.preservedDeviceId;
      if (payload.userId && preservedId) {
        SocketRegistry.disconnectOtherDevices(payload.userId.toString(), preservedId);
      }

      logger.info(`🔴 SESSION.ALL_OTHERS_REVOKED event processed for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SESSION.ALL_OTHERS_REVOKED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SESSION.ALL_REVOKED, async (payload) => {
    try {
      // payload expects: { userId }
      if (payload.userId) {
        SocketRegistry.disconnectAll(payload.userId.toString());
      }

      logger.info(`🔴 SESSION.ALL_REVOKED event processed for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SESSION.ALL_REVOKED event: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 2: Security & Audit Events
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.SESSION.SUSPICIOUS_ACTIVITY, async (payload) => {
    try {
      // payload expects: { email, userId, deviceName, ipAddress, location }

      // Queue critical security alert email for unrecognized logins
      if (payload.email && JOBS.SECURITY_ALERT_EMAIL) {
        await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
          email: payload.email,
          deviceName: payload.deviceName,
          ipAddress: payload.ipAddress,
          location: payload.location,
          timestamp: new Date()
        });
      }

      logger.info(`🚨 SESSION.SUSPICIOUS_ACTIVITY event processed for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SESSION.SUSPICIOUS_ACTIVITY event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SESSION.EXPIRED, (payload) => {
    // payload expects: { userId, sessionId }
    // Usually triggered by a background cleanup cron job
    logger.info(`⚠️ SESSION.EXPIRED event processed for session: ${payload?.sessionId}`);
  });

};

module.exports = registerSessionEvents;