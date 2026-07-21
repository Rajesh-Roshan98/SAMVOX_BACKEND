// Adjust the relative path if your socketevents.js is located elsewhere
const SOCKET_EVENTS = require("../../constants/socketevents");
const { getIo } = require("../socketServer");

const notificationHandler = {
  pushNotification: (userId, notificationData) => {
    try {
      const io = getIo();
      // Sends to the user's personal room, updating ALL their active devices instantly
      io.to(`user_${userId}`).emit(SOCKET_EVENTS.NEW_NOTIFICATION, notificationData);
    } catch (error) {
      console.error("Failed to push socket notification:", error.message);
    }
  }
};

module.exports = notificationHandler;