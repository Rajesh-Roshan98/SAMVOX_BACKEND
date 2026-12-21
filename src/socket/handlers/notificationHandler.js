/**
 * @file notificationHandler.js
 * @description Dedicated Socket.IO event handler for the Notification Module.
 * Mounts directly in socketServer.js and processes client fast-path actions.
 */

const mongoose = require("mongoose");
const NotificationService = require("../../services/notificationService");
const CacheService = require("../../services/cacheService");
const { SOCKET_EVENTS, ERROR_CODES, API_MESSAGES } = require("../../constants");
const logger = require("../../config/loggerConfig");

/**
 * Handles incoming Socket.io events from the client specifically for notifications.
 * @param {Object} io - Socket.io server instance
 * @param {Object} socket - Authenticated socket connection
 */
const notificationHandler = (io, socket) => {
  // Extract authenticated user ID securely from socket middleware
  const userId = (socket.user?._id || socket.user?.userId || socket.userId)?.toString();

  if (!userId) {
    logger.warn("⚠️ NotificationHandler: Socket missing authenticated user context. Dropping listeners.");
    return;
  }

  // ==========================================
  // 🔥 PHASE 1: FAST-PATH MARK READ ACTIONS
  // ==========================================

  /**
   * Fast-path: Mark a single notification as read
   */
  socket.on(SOCKET_EVENTS.NOTIFICATION_MARK_READ, async (payload) => {
    try {
      const notificationId = typeof payload === "string" ? payload : payload?.notificationId;

      // Validate ObjectId to prevent malformed queries
      if (notificationId && mongoose.Types.ObjectId.isValid(notificationId)) {
        // Rate limit check
        const isAllowed = await CacheService.checkNotificationActionLimit(userId);
        if (!isAllowed) {
          logger.warn(`🛑 Rate limit blocked socket mark-read from user: ${userId}`);
          return socket.emit(SOCKET_EVENTS.NOTIFICATION_ERROR, {
            error: API_MESSAGES.SOCKET_RATE_LIMIT,
            errorCode: ERROR_CODES.SYS_002,
          });
        }

        await NotificationService.markAsRead(notificationId, userId);
      }
    } catch (error) {
      logger.error(`❌ Socket Notification Mark Read Error: ${error.message}`);
      socket.emit(SOCKET_EVENTS.NOTIFICATION_ERROR, {
        error: error.isOperational ? error.message : API_MESSAGES.SERVER_ERROR,
        errorCode: error.errorCode || ERROR_CODES.SYS_000,
      });
    }
  });

  /**
   * Fast-path: Mark all notifications as read (optional category filter)
   */
  socket.on(SOCKET_EVENTS.NOTIFICATION_MARK_ALL_READ, async (payload) => {
    try {
      const isAllowed = await CacheService.checkNotificationActionLimit(userId);
      if (!isAllowed) {
        logger.warn(`🛑 Rate limit blocked socket mark-all-read from user: ${userId}`);
        return socket.emit(SOCKET_EVENTS.NOTIFICATION_ERROR, {
          error: API_MESSAGES.SOCKET_RATE_LIMIT,
          errorCode: ERROR_CODES.SYS_002,
        });
      }

      const category = payload?.category || null;
      await NotificationService.markAllAsRead(userId, category);
    } catch (error) {
      logger.error(`❌ Socket Notification Mark All Read Error: ${error.message}`);
      socket.emit(SOCKET_EVENTS.NOTIFICATION_ERROR, {
        error: error.isOperational ? error.message : API_MESSAGES.SERVER_ERROR,
        errorCode: error.errorCode || ERROR_CODES.SYS_000,
      });
    }
  });

  /**
   * Fast-path: Bulk mark multiple notifications as read
   */
  socket.on(SOCKET_EVENTS.NOTIFICATION_MARK_MANY_READ, async (payload) => {
    try {
      const notificationIds = payload?.notificationIds || [];

      const validIds = notificationIds.filter((id) => id && mongoose.Types.ObjectId.isValid(id));
      if (validIds.length === 0) {
        return socket.emit(SOCKET_EVENTS.NOTIFICATION_ERROR, {
          error: API_MESSAGES.NO_NOTIFICATIONS_SELECTED,
          errorCode: ERROR_CODES.NTF_006,
        });
      }

      const isAllowed = await CacheService.checkNotificationActionLimit(userId);
      if (!isAllowed) {
        logger.warn(`🛑 Rate limit blocked socket batch mark-read from user: ${userId}`);
        return socket.emit(SOCKET_EVENTS.NOTIFICATION_ERROR, {
          error: API_MESSAGES.SOCKET_RATE_LIMIT,
          errorCode: ERROR_CODES.SYS_002,
        });
      }

      await NotificationService.markManyAsRead(validIds, userId);
    } catch (error) {
      logger.error(`❌ Socket Notification Batch Mark Read Error: ${error.message}`);
      socket.emit(SOCKET_EVENTS.NOTIFICATION_ERROR, {
        error: error.isOperational ? error.message : API_MESSAGES.SERVER_ERROR,
        errorCode: error.errorCode || ERROR_CODES.SYS_000,
      });
    }
  });

  // ==========================================
  // 🔥 PHASE 2: SYNCHRONIZATION & ACKNOWLEDGMENTS
  // ==========================================

  /**
   * Client reconnect / Tab wake: Sync unread count
   */
  socket.on(SOCKET_EVENTS.NOTIFICATION_GET_COUNT, async (payload) => {
    try {
      const category = payload?.category || null;
      const countData = await NotificationService.getUnreadCount(userId, category);
      socket.emit(SOCKET_EVENTS.NOTIFICATION_COUNT_UPDATED, countData);
    } catch (error) {
      logger.error(`❌ Socket Notification Count Sync Error: ${error.message}`);
    }
  });

  /**
   * Client delivery ACK: Marks notification delivered in DB
   */
  socket.on(SOCKET_EVENTS.NOTIFICATION_DELIVERED_ACK, async (payload) => {
    try {
      const notificationId = payload?.notificationId;
      if (notificationId && mongoose.Types.ObjectId.isValid(notificationId)) {
        await NotificationService.markDelivered(notificationId, userId);
      }
    } catch (error) {
      logger.error(`❌ Socket Notification Delivery ACK Error: ${error.message}`);
    }
  });
};

module.exports = notificationHandler;