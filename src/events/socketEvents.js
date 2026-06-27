const eventBus = require("./eventBus");
const SOCKET_EVENTS = require("../constants/socketEvents");
const logger = require("../config/loggerConfig");

/**
 * Initializes the bridge between internal Node events and the Socket.IO server.
 * @param {Object} io - The initialized Socket.io server instance
 */
const initSocketBridge = (io) => {
  
  // Bridge: Send live notification to a specific user
  eventBus.on("socket:send_notification", (notification) => {
    try {
      const recipientRoom = `user_${notification.recipient.toString()}`;
      io.to(recipientRoom).emit(SOCKET_EVENTS.NEW_NOTIFICATION, notification);
    } catch (error) {
      logger.error(`Socket Bridge Error (Notification): ${error.message}`);
    }
  });

  // Bridge: User status changed (e.g., went offline due to timeout)
  eventBus.on("socket:user_status_change", ({ userId, status }) => {
    try {
      // Broadcast to everyone that this user's status changed
      io.emit(SOCKET_EVENTS.USER_OFFLINE, { userId, status });
    } catch (error) {
      logger.error(`Socket Bridge Error (Status): ${error.message}`);
    }
  });

};

module.exports = initSocketBridge;