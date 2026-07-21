const { getIo } = require("../socketServer");
const logger = require("../../config/loggerConfig");

const socketHelpers = {
  extractUserId: (socket) => socket.user?.userId,
  
  // Creates a unique, safe room name for 1-on-1 chats based on the two user IDs
  getDirectChatRoomName: (userId1, userId2) => {
    const ids = [userId1.toString(), userId2.toString()].sort();
    return `chat_${ids[0]}_${ids[1]}`;
  },

  // 🔥 Safely handles real-time emissions without crashing the HTTP REST API
  emitToRoom: (room, event, payload) => {
    try {
      const io = getIo();
      io.to(room).emit(event, payload);
    } catch (error) {
      // 🛑 The error is caught here! It will NOT crash your REST controllers.
      logger.error(`Socket Emission Failed [Event: ${event}, Room: ${room}]: ${error.message}`);
    }
  }
};

module.exports = socketHelpers;