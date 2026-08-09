const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Queues and Constants
const { notificationQueue } = require("../queues/notificationQueue");
const { mediaQueue } = require("../queues/mediaQueue");
const { EVENT_CONSTANTS, JOBS } = require("../constants");

/**
 * Registers all user-related event listeners to the global bus.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerUserEvents = (eventBus) => {

  /**
   * ==========================================
   * 🔥 Phase 1: Core User & Profile Events
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.USER.PROFILE_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, updatedData, oldAvatarPublicId }

      // 1. Queue old avatar for background deletion if avatar was changed/deleted
      if (payload.oldAvatarPublicId) {
        await mediaQueue.add(JOBS.DELETE_AVATAR, {
          publicId: payload.oldAvatarPublicId
        });
      }

      logger.info(`✅ USER.PROFILE_UPDATED event processed for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in USER.PROFILE_UPDATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.USER.ONLINE, (payload) => {
      // payload expects: { userId, lastSeen }
      logger.info(`🟢 USER.ONLINE event processed for user: ${payload?.userId}`);
  });

  eventBus.onUnique(EVENT_CONSTANTS.USER.OFFLINE, (payload) => {
      // payload expects: { userId, lastSeen }
      logger.info(`🔴 USER.OFFLINE event processed for user: ${payload?.userId}`);
  });

  /**
   * ==========================================
   * 🔥 Phase 2: User Relationships (Block & Mute)
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.USER.BLOCKED, async (payload) => {
    try {
      // payload expects: { userId, targetUserId }

      // Queue security alert / push notification if required
      if (JOBS.PUSH_USER_BLOCKED) {
        await notificationQueue.add(JOBS.PUSH_USER_BLOCKED, {
          blockerId: payload.userId,
          blockedId: payload.targetUserId
        });
      }

      logger.info(`✅ USER.BLOCKED event processed: ${payload.userId} blocked ${payload.targetUserId}`);
    } catch (error) {
      logger.error(`❌ Error in USER.BLOCKED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.USER.UNBLOCKED, (payload) => {
    // payload expects: { userId, targetUserId }
    logger.info(`✅ USER.UNBLOCKED event processed: ${payload.userId} unblocked ${payload.targetUserId}`);
  });

  eventBus.onUnique(EVENT_CONSTANTS.USER.REPORTED, async (payload) => {
    try {
      // payload expects: { reporterId, reportedUserId, reason, details }

      if (JOBS.PUSH_USER_REPORTED) {
        await notificationQueue.add(JOBS.PUSH_USER_REPORTED, {
          reporterId: payload.reporterId,
          reportedUserId: payload.reportedUserId,
          reason: payload.reason,
          details: payload.details
        });
      }

      logger.info(`🚨 USER.REPORTED event processed: User ${payload.reporterId} reported ${payload.reportedUserId}`);
    } catch (error) {
      logger.error(`❌ Error in USER.REPORTED event: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 3: Lifecycle & Account Cleanup
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.USER.DELETED, async (payload) => {
    try {
      // payload expects: { userId, avatarPublicId, coverImagePublicId }

      // 1. Clean up media from Cloudinary via mediaQueue
      if (payload.avatarPublicId) {
        await mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: payload.avatarPublicId });
      }

      logger.info(`✅ USER.DELETED event processed for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in USER.DELETED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.USER.PRIVACY_UPDATED, (payload) => {
    // payload expects: { userId, privacySettings }
    logger.info(`✅ USER.PRIVACY_UPDATED event processed for user: ${payload?.userId}`);
  });

};

module.exports = registerUserEvents;