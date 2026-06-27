const EMITTERS = require("../utils/emitters");
const { getIo } = require("../socketServer");

const notificationHandler = {
  pushNotification: (userId, notificationData) => {
    try {
      const io = getIo();
      // Sends to the user's personal room, updating ALL their active devices instantly
      io.to(`user_${userId}`).emit(EMITTERS.NEW_NOTIFICATION, notificationData);
    } catch (error) {
      console.error("Failed to push socket notification:", error.message);
    }
  }
};

module.exports = notificationHandler;