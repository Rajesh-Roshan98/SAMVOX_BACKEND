const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Repositories, Sockets, and Constants
const NotificationRepository = require("../repositories/notificationRepository");
const socketHelpers = require("../socket/utils/socketHelpers"); 
const {EVENT_CONSTANTS} = require("../constants");

/**
 * Registers all notification-related event listeners to the global bus.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerNotificationEvents = (eventBus) => {

  /**
   * Triggered when a user is added to a new group, receives a system alert, etc.
   */
  eventBus.onUnique(EVENT_CONSTANTS.NOTIFICATION.CREATE, async (notificationData) => {
    try {
      // 1. Save to MongoDB via the Repository (No direct DB Models!)
      const notification = await NotificationRepository.create(notificationData);
      
      // 2. Real-time Socket.IO emission
      // Directly trigger the socket helper instead of bouncing another event off the eventBus
      if (notification.recipient) {
        socketHelpers.emitToUser(
          notification.recipient.toString(), 
          EVENT_CONSTANTS.NOTIFICATION.CREATE, 
          notification
        );
      }

      // 3. (Optional) Background Push Notifications
      // If you want offline users to get a lock-screen notification, you can wire up 
      // your notificationQueue here just like we did in messageEvents.js
      
      logger.info(`✅ Notification generated and pushed to user: ${notification.recipient}`);

    } catch (error) {
      logger.error(`❌ Error in NOTIFICATION.CREATE event: ${error?.message || String(error)}`);
    }
  });

};

// 🔥 Export the registration function instead of the bus itself
module.exports = registerNotificationEvents;