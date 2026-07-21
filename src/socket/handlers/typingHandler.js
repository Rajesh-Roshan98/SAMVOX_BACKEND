// 🔥 NEW: Imported standard logger and centralized constants
const logger = require("../../config/loggerConfig");
const { SOCKET_EVENTS } = require("../../constants");

/**
 * Dedicated handler for real-time Typing Indicators.
 */
const typingHandler = (io, socket) => {
  // Listen for the client telling us they are typing
  socket.on(SOCKET_EVENTS.TYPING_START, (payload) => {
    try {
      const { targetId, targetModel } = payload;
      
      // Safely extract userId from the socket session
      const userId = socket.user?.userId;
      if (!userId || !targetId) return;

      // 🔥 ARCHITECTURE FIX: Standardized global room naming using the raw ObjectId
      const room = targetId.toString();
      
      // Broadcast to everyone in the room EXCEPT the person typing
      socket.to(room).emit(SOCKET_EVENTS.TYPING_START, { userId, targetId });
      
    } catch (error) {
      logger.error(`❌ Socket Typing Start Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.TYPING_STOP, (payload) => {
    try {
      const { targetId, targetModel } = payload;
      
      const userId = socket.user?.userId;
      if (!userId || !targetId) return;

      // 🔥 ARCHITECTURE FIX: Standardized global room naming using the raw ObjectId
      const room = targetId.toString();
      
      socket.to(room).emit(SOCKET_EVENTS.TYPING_STOP, { userId, targetId });
      
    } catch (error) {
      logger.error(`❌ Socket Typing Stop Error: ${error.message}`);
    }
  });
};

module.exports = typingHandler;