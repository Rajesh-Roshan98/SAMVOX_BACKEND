// 🔥 NEW: Imported standard logger and centralized constants
const logger = require("../../config/loggerConfig");
const { SOCKET_EVENTS } = require("../../constants");
const MessageService = require("../../services/messageService");
const CacheService = require("../../services/cacheService"); // 🔥 IMPORT CACHE SERVICE

/**
 * Dedicated handler for Read Receipts (Blue Ticks).
 * Processes both bulk chat reads and single message read acknowledgments.
 */
const seenHandler = (io, socket) => {
  // 🔥 UPDATED: Now uses your official SOCKET_EVENTS.MESSAGE_SEEN constant
  socket.on(SOCKET_EVENTS.MESSAGE_SEEN, async (payload) => {
    try {
      // Safely extract data depending on if it's a single message or a full chat update
      const { targetId, targetModel, messageId } = payload;
      
      // Extract userId securely from the socket session, or fallback to the payload
      const userId = socket.user?.userId || payload.currentUser?._id;
      
      if (!userId) {
        logger.warn("⚠️ Seen Handler: No user ID found to mark messages as seen.");
        return;
      }

      // ==========================================
      // 🔥 NEW: RATE LIMIT CHECK
      // ==========================================
      const isAllowed = await CacheService.checkSocketSeenLimit(userId);
      if (!isAllowed) {
        logger.warn(`🛑 Rate limit blocked socket SEEN spam from user: ${userId}`);
        return; // Silent drop, ignore the spam without crashing
      }

      // ==========================================
      // 🔥 DATABASE UPDATES (All Phases Supported)
      // ==========================================
      
      if (messageId) {
        // NEW LOGIC: Single message marked as seen (Matches our new Controller)
        await MessageService.markSeen(messageId, { _id: userId });
      } else if (targetId) {
        // EXISTING LOGIC PRESERVED: Bulk update all messages in a chat/group
        await MessageService.markAsRead(targetId, userId);
      }

      // ==========================================
      // 🔥 REAL-TIME BROADCAST
      // ==========================================
      
      // 🔥 SAFEGUARD: Prevent crash if targetId is missing from the socket payload
      if (!targetId) return; 

      // 🔥 ARCHITECTURE FIX: Standardized global room naming using the raw ObjectId
      const room = targetId.toString();

      // Broadcast to the room that the message(s) were read
      socket.to(room).emit(SOCKET_EVENTS.MESSAGE_SEEN, { 
        userId, 
        targetId, 
        messageId 
      });

      logger.info(`👀 User ${userId} marked messages as seen in room ${room}`);

    } catch (error) {
      // 🔥 UPDATED: Now routes errors to your central logger instead of the console
      logger.error(`❌ Seen Handler Error: ${error.message || String(error)}`);
    }
  });
};

module.exports = seenHandler;