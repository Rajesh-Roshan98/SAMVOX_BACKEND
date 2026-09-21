/**
 * @file notificationEmitters.js
 * @description Dedicated Socket.IO emitters for the Notification Module.
 * Broadcasts outbound real-time notifications, unread counts, and deletion events to user rooms.
 */

const socketHelpers = require("./socketHelpers");
const { SOCKET_EVENTS } = require("../../constants");
const logger = require("../../config/loggerConfig");

const NotificationEmitters = {
  // ==========================================
  // 🔥 Real-Time Notification Broadcasts
  // ==========================================

  /**
   * Emits a newly created notification directly to the recipient's personal user room.
   * @param {String} recipientId - Target user ID
   * @param {Object} notificationPayload - Mapped notification response object
   */
  emitNewNotification: (recipientId, notificationPayload) => {
    if (!recipientId || !notificationPayload) return;
    logger.info(`📡 Broadcasting NEW notification to user: ${recipientId}`);
    socketHelpers.emitToUser(recipientId.toString(), SOCKET_EVENTS.NOTIFICATION_NEW, notificationPayload);
  },

  /**
   * Syncs unread badge count to all connected devices/tabs for a user.
   * @param {String} recipientId - Target user ID
   * @param {Object} countPayload - { unreadCount, categories }
   */
  emitUnreadCountUpdated: (recipientId, countPayload) => {
    if (!recipientId || countPayload === undefined) return;
    socketHelpers.emitToUser(recipientId.toString(), SOCKET_EVENTS.NOTIFICATION_COUNT_UPDATED, countPayload);
  },

  /**
   * Broadcasts that a single notification or batch was read (sync across secondary devices).
   * @param {String} recipientId - Target user ID
   * @param {Object} payload - { notificationId, notificationIds, isAllRead, category }
   */
  emitNotificationRead: (recipientId, payload) => {
    if (!recipientId) return;
    logger.info(`📡 Broadcasting NOTIFICATION READ to user: ${recipientId}`);
    socketHelpers.emitToUser(recipientId.toString(), SOCKET_EVENTS.NOTIFICATION_READ, payload);
  },

  /**
   * Broadcasts that notifications were soft-deleted to update open UI trays.
   * @param {String} recipientId - Target user ID
   * @param {Object} payload - { notificationId, notificationIds }
   */
  emitNotificationDeleted: (recipientId, payload) => {
    if (!recipientId) return;
    logger.info(`📡 Broadcasting NOTIFICATION DELETED to user: ${recipientId}`);
    socketHelpers.emitToUser(recipientId.toString(), SOCKET_EVENTS.NOTIFICATION_DELETED, payload);
  },
};

module.exports = NotificationEmitters;