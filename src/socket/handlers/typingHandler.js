const logger = require("../../config/loggerConfig");
const { SOCKET_EVENTS } = require("../../constants");
const CacheService = require("../../services/cacheService"); // 🔥 TEACHER FIX: Imported CacheService for rate limits and deduplication

/**
 * Dedicated handler for real-time Typing Indicators.
 */
const typingHandler = (io, socket) => {
  // Listen for the client telling us they are typing
  // 🔥 UPDATED: Made the callback async to support Redis checks
  socket.on(SOCKET_EVENTS.TYPING_START, async (payload) => {
    try {
      // 🔥 TEACHER FIX #1: Removed unused 'targetModel' variable
      const { targetId } = payload;
      
      // Safely extract userId from the socket session
      const userId = socket.user?.userId;
      if (!userId || !targetId) return;

      // ==========================================
      // 🔥 TEACHER FIX #2: RATE LIMIT CHECK
      // Prevent users from spamming 500 requests a second
      // ==========================================
      const isAllowed = await CacheService.checkSocketSeenLimit(userId);
      if (!isAllowed) {
        logger.warn(`🛑 Rate limit blocked TYPING spam from user: ${userId}`);
        return;
      }

      // ==========================================
      // 🔥 TEACHER FIX #3: REDIS DEDUPLICATION
      // Prevent broadcasting on every single keystroke (5-second throttle)
      // ==========================================
      const isNewTypingSession = await CacheService.setTypingThrottleLock(userId, targetId);
      if (!isNewTypingSession) {
        return; // Silently drop duplicated typing events within the 5s window
      }

      // 🔥 ARCHITECTURE FIX: Standardized global room naming using the raw ObjectId
      const room = targetId.toString();
      
      // Broadcast to everyone in the room EXCEPT the person typing
      socket.to(room).emit(SOCKET_EVENTS.TYPING_START, { userId, targetId });
      
    } catch (error) {
      logger.error(`❌ Socket Typing Start Error: ${error.message}`);
    }
  });

  // 🔥 UPDATED: Made the callback async to support potential future database/cache needs
  socket.on(SOCKET_EVENTS.TYPING_STOP, async (payload) => {
    try {
      // 🔥 TEACHER FIX #1: Removed unused 'targetModel' variable
      const { targetId } = payload;
      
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