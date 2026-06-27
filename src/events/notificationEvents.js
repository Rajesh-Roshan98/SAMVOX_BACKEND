const eventBus = require("./eventBus");
const Notification = require("../models/Notification");
const logger = require("../config/loggerConfig");

/**
 * Triggered when a user is added to a new group or receives a system alert.
 */
eventBus.on("notification:create", async (notificationData) => {
  try {
    // 1. Save to MongoDB
    const notification = await Notification.create(notificationData);
    
    // 2. (Optional) If you have Firebase/APNs configured later, trigger it here
    // await pushNotificationService.send(notification);

    // 3. Tell the socket bridge to push this to the live user
    eventBus.emit("socket:send_notification", notification);

  } catch (error) {
    logger.error(`❌ Error generating notification: ${error.message}`);
  }
});

module.exports = eventBus;