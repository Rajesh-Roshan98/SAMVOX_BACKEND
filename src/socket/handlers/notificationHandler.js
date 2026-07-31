// 🔥 TWEAK 1: Updated to use your beautifully centralized constants index!
const { SOCKET_EVENTS } = require("../../constants");
const { getIo } = require("../socketServer");
const socketHelpers = require("../utils/socketHelpers");
const logger = require("../../config/loggerConfig");

const notificationHandler = {
  pushNotification: (userId, notificationData) => {
    try {
      // ==========================================
      // 🔥 TEACHER FIX: Strict payload and ID validation
      // Prevents crashing or emitting malformed payloads to the client.
      // ==========================================
      if (!userId || !notificationData?.id) {
        logger.warn("⚠️ Notification Handler: Invalid payload or missing notification ID. Dropping push.");
        return;
      }

      // Sends to the user's personal room, updating ALL their active devices instantly
      socketHelpers.emitToUser(userId, SOCKET_EVENTS.NEW_NOTIFICATION, notificationData);
    } catch (error) {
      // 🔥 TWEAK 2: Replaced console.error with logger.error
      logger.error(`❌ Failed to push socket notification for user ${userId}: ${error.message}`);
    }
  }
};

module.exports = notificationHandler;