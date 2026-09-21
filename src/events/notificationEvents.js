/**
 * @file notificationEvents.js
 * @description Centralized EventBus listeners and dispatchers for the Notification Module.
 * Integrates real-time Socket.IO emitters, BullMQ background queues, and cross-device sync.
 */

const logger = require("../config/loggerConfig");
const NotificationEmitters = require("../socket/utils/notificationEmitters");
const { emailQueue } = require("../queues/emailQueue");
const { notificationQueue } = require("../queues/notificationQueue");
const { EVENT_CONSTANTS, JOBS } = require("../constants");

/**
 * Registers all notification-related event listeners to the global event bus.
 * @param {Object} eventBus - The singleton event bus instance
 */
const registerNotificationEvents = (eventBus) => {
  // ==========================================
  // 🔥 PHASE 1: CORE NOTIFICATION LIFECYCLE LISTENERS
  // ==========================================

  /**
   * 1. Notification Created Event
   * Triggered when a database notification is created.
   * Dispatches real-time WebSocket push, enqueues push/email workers, and updates badge counters.
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.CREATED, async (payload) => {
    try {
      const { notification, recipientId, unreadCount } = payload;
      const targetUserId = (recipientId || notification?.recipientId || notification?.recipient)?.toString();

      if (!targetUserId) {
        logger.warn("⚠️ Notification Created Event: Missing recipientId. Dropping broadcast.");
        return;
      }

      // 1. Emit real-time WebSocket push directly to the user's isolated room
      NotificationEmitters.emitNewNotification(targetUserId, notification);

      // 2. If unread count was provided or can be fetched, sync the badge counter
      if (unreadCount !== undefined) {
        NotificationEmitters.emitUnreadCountUpdated(targetUserId, { unreadCount });
      }

      // 3. Dispatch to BullMQ worker if external channels (Push / Email) are enabled
      if (notificationQueue && notification?.channels && Array.isArray(notification.channels)) {
        if (notification.channels.includes("push") || notification.channels.includes("email")) {
          await notificationQueue.add(JOBS.PROCESS_BULK_NOTIFICATION, {
            notificationId: notification._id || notification.id,
            recipientId: targetUserId,
            title: notification.title,
            body: notification.body,
            channels: notification.channels,
            data: notification.data || {},
          });
        }
      }

      logger.info(`✅ [EventBus] Notification created and broadcasted to user: ${targetUserId}`);
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.CREATED event: ${error.message}`);
    }
  });

  /**
   * 2. Single Notification Read Event
   * Syncs the read state across all open browser tabs/devices of the user.
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.READ, async (payload) => {
    try {
      const { notificationId, userId, unreadCount } = payload;
      if (!userId || !notificationId) return;

      NotificationEmitters.emitNotificationRead(userId, {
        notificationId,
        isRead: true,
      });

      if (unreadCount !== undefined) {
        NotificationEmitters.emitUnreadCountUpdated(userId, { unreadCount });
      }
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.READ event: ${error.message}`);
    }
  });

  /**
   * 3. Multiple Notifications Read Event (Batch)
   * Syncs batch-read states across all open tabs.
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.READ_MANY, async (payload) => {
    try {
      const { notificationIds, userId, unreadCount, category } = payload;
      if (!userId || !notificationIds) return;

      NotificationEmitters.emitNotificationRead(userId, {
        notificationIds,
        isRead: true,
        category: category || null,
      });

      if (unreadCount !== undefined) {
        NotificationEmitters.emitUnreadCountUpdated(userId, { unreadCount });
      }
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.READ_MANY event: ${error.message}`);
    }
  });

  /**
   * 4. All Notifications Read Event
   * Immediately resets the badge count to 0 across all active devices.
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.ALL_READ, async (payload) => {
    try {
      const { userId, category, unreadCount = 0 } = payload;
      if (!userId) return;

      NotificationEmitters.emitNotificationRead(userId, {
        isAllRead: true,
        category: category || null,
      });

      NotificationEmitters.emitUnreadCountUpdated(userId, { unreadCount });
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.ALL_READ event: ${error.message}`);
    }
  });

  /**
   * 5. Single / Multiple Notifications Deleted Event
   * Instructs open client trays to remove the items from their views.
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.DELETED, async (payload) => {
    try {
      const { notificationId, userId, unreadCount } = payload;
      if (!userId || !notificationId) return;

      NotificationEmitters.emitNotificationDeleted(userId, { notificationId });

      if (unreadCount !== undefined) {
        NotificationEmitters.emitUnreadCountUpdated(userId, { unreadCount });
      }
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.DELETED event: ${error.message}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.DELETED_MANY, async (payload) => {
    try {
      const { notificationIds, userId, unreadCount } = payload;
      if (!userId || !notificationIds) return;

      NotificationEmitters.emitNotificationDeleted(userId, { notificationIds });

      if (unreadCount !== undefined) {
        NotificationEmitters.emitUnreadCountUpdated(userId, { unreadCount });
      }
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.DELETED_MANY event: ${error.message}`);
    }
  });

  /**
   * 6. Notification Delivered Acknowledgment Event
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.DELIVERED, async (payload) => {
    try {
      const { notificationId, userId, deliveredAt } = payload;
      logger.info(`📦 [Delivery ACK] Notification ${notificationId} confirmed on client: ${userId} at ${deliveredAt}`);
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.DELIVERED event: ${error.message}`);
    }
  });

  // ==========================================
  // 🔥 PHASE 2: CROSS-MODULE QUEUE CONSUMERS (Section 12 Strategy)
  // ==========================================

  /**
   * Security Alert Consumer: Triggered on suspicious logins or password resets
   */
  eventBus.onUnique(EVENT_CONSTANTS.AUTH.LOCKOUT_TRIGGERED, async (payload) => {
    try {
      const { userId, email, ip } = payload;
      if (!userId) return;

      if (notificationQueue && JOBS.PUSH_NEW_LOGIN) {
        await notificationQueue.add(JOBS.PUSH_NEW_LOGIN, {
          userId,
          deviceName: "Security Lockout",
          ipAddress: ip,
          location: "Security Event",
        });
      }

      // 🔥 Also dispatch email notification for critical security lockout
      if (email && emailQueue && JOBS.SECURITY_ALERT_EMAIL) {
        await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
          email,
          title: "Account Security Lockout Alert",
          ipAddress: ip,
          timestamp: new Date(),
        });
      }

      logger.info(`🚨 [EventBus] AUTH.LOCKOUT_TRIGGERED queued for user: ${userId}`);
    } catch (error) {
      logger.error(`❌ [EventBus] Error processing LOCKOUT_TRIGGERED notification: ${error.message}`);
    }
  });

  /**
   * Session Login Alert Consumer: Triggered on new device login
   */
  eventBus.onUnique(EVENT_CONSTANTS.SESSION.SUSPICIOUS_ACTIVITY, async (payload) => {
    try {
      const { userId, email, deviceName, ipAddress, location } = payload;
      if (!userId) return;

      if (notificationQueue && JOBS.PUSH_NEW_LOGIN) {
        await notificationQueue.add(JOBS.PUSH_NEW_LOGIN, {
          userId,
          deviceName: deviceName || "Unknown Device",
          ipAddress,
          location,
        });
      }

      // 🔥 Also dispatch email notification for suspicious device login
      if (email && emailQueue && JOBS.SECURITY_ALERT_EMAIL) {
        await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
          email,
          deviceName: deviceName || "Unknown Device",
          ipAddress,
          location,
          timestamp: new Date(),
        });
      }

      logger.info(`🚨 [EventBus] SESSION.SUSPICIOUS_ACTIVITY queued for user: ${userId}`);
    } catch (error) {
      logger.error(`❌ [EventBus] Error processing SUSPICIOUS_ACTIVITY notification: ${error.message}`);
    }
  });

      // 3. (Optional) Background Push Notifications
      // If you want offline users to get a lock-screen notification, you can wire up 
      // your notificationQueue here just like we did in messageEvents.js

  // ==========================================
  // 🔥 PHASE 3: 7-DAY INACTIVITY EMAIL DIGEST LISTENER
  // ==========================================

  /**
   * Listens for the 7-day inactivity digest event emitted from NotificationService
   * and enqueues the job into emailQueue for background delivery.
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.DIGEST_GENERATED, async (payload) => {
    try {
      const { email, name, missedCount } = payload;
      if (!email) {
        logger.warn("⚠️ [EventBus] NOTIFICATION.DIGEST_GENERATED dropped: Missing recipient email.");
        return;
      }

      if (emailQueue && JOBS.SEND_EMAIL_DIGEST) {
        await emailQueue.add(JOBS.SEND_EMAIL_DIGEST, {
          email,
          name: name || "User",
          count: missedCount || 0,
          breakdown: payload.breakdown || {},
          highlights: payload.highlights || [],
          timestamp: new Date()
        });
      }

      logger.info(`📧 [EventBus] Queued 7-day inactivity digest email for: ${email}`);
    } catch (error) {
      logger.error(`❌ [EventBus] Error in NOTIFICATION.DIGEST_GENERATED event: ${error?.message || String(error)}`);
    }
  });
};

module.exports = registerNotificationEvents;