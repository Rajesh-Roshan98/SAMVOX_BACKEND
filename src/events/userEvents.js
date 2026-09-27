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
      // payload expects: { userId, updatedData, oldAvatarPublicId, oldCoverImagePublicId }

      // 1. Queue old avatar for deletion if replaced
      if (payload.oldAvatarPublicId && JOBS.DELETE_AVATAR) {
        await mediaQueue.add(JOBS.DELETE_AVATAR, {
          publicId: payload.oldAvatarPublicId
        });
      }

      // 2. Queue old cover photo for deletion if replaced
      if (payload.oldCoverImagePublicId && JOBS.DELETE_AVATAR) {
        await mediaQueue.add(JOBS.DELETE_AVATAR, {
          publicId: payload.oldCoverImagePublicId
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

  // Soft Deletion Log (Triggered when user initiates 30-day grace period deletion)
  eventBus.onUnique(EVENT_CONSTANTS.USER.DELETION_SCHEDULED, (payload) => {
    // payload expects: { userId, gracePeriodEndsAt }
    logger.info(`⏳ USER.DELETION_SCHEDULED: User ${payload?.userId} is in 30-day grace period until ${payload?.gracePeriodEndsAt}. Media preserved.`);
  });

  // Permanent Purge (Triggered ONLY by the background cron job after 30 days expire)
  eventBus.onUnique(EVENT_CONSTANTS.USER.PERMANENTLY_DELETED, async (payload) => {
    try {
      // payload expects: { userId, avatarPublicId, coverImagePublicId }

      // 1. Permanently delete avatar from Cloudinary
      if (payload.avatarPublicId) {
        const isUrl = payload.avatarPublicId.startsWith("http://") || payload.avatarPublicId.startsWith("https://");
        const jobName = isUrl ? JOBS.DELETE_AVATAR : (JOBS.DELETE_MEDIA || JOBS.DELETE_AVATAR);
        await mediaQueue.add(jobName, {
          publicId: payload.avatarPublicId,
          resourceType: "image",
        })?.catch((err) => {
          logger.error(`❌ Failed to enqueue avatar purge for user ${payload.userId}: ${err.message}`);
        });
      }

      // 2. Permanently delete cover image from Cloudinary
      if (payload.coverImagePublicId) {
        const isUrl = payload.coverImagePublicId.startsWith("http://") || payload.coverImagePublicId.startsWith("https://");
        const jobName = isUrl ? JOBS.DELETE_AVATAR : (JOBS.DELETE_MEDIA || JOBS.DELETE_AVATAR);
        await mediaQueue.add(jobName, {
          publicId: payload.coverImagePublicId,
          resourceType: "image",
        })?.catch((err) => {
          logger.error(`❌ Failed to enqueue cover image purge for user ${payload.userId}: ${err.message}`);
        });
      }

      logger.info(`🗑️ USER.PERMANENTLY_DELETED event processed: Media purged for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in USER.PERMANENTLY_DELETED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.USER.PRIVACY_UPDATED, (payload) => {
    // payload expects: { userId, privacySettings }
    logger.info(`✅ USER.PRIVACY_UPDATED event processed for user: ${payload?.userId}`);
  });

};

module.exports = registerUserEvents;