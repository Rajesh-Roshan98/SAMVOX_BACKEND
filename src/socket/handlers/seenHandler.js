const logger = require("../../config/loggerConfig");
const { SOCKET_EVENTS } = require("../../constants");
const MessageService = require("../../services/messageService");
const CacheService = require("../../services/cacheService");
const SettingsRepository = require("../../repositories/settingsRepository");
const ChatRepository = require("../../repositories/chatRepository");
const chatRooms = require("../rooms/chatRooms");

/**
 * Dedicated handler for Read Receipts (Blue Ticks).
 * Processes both bulk chat reads and single message read acknowledgments.
 */
const seenHandler = (io, socket) => {
  // 🔥 UPDATED: Now uses your official SOCKET_EVENTS.MESSAGE_SEEN constant
  socket.on(SOCKET_EVENTS.MESSAGE_SEEN, async (payload) => {
    try {
      // Safely extract data depending on if it's a single message or a full chat update
      const { targetId, targetModel, messageId } = payload || {};
      
      // Extract userId securely from the socket session, or fallback to the payload
      const userId = socket.user?.userId || socket.user?._id;
      if (!userId || !targetId) {
        logger.warn("⚠️ Seen Handler: Missing userId or targetId. Dropping payload.");
        return;
      }
      if (!socket.rooms.has(targetId.toString())) {
        const joined = await chatRooms.joinChat(socket, targetId);
        if (!joined && !socket.rooms.has(targetId.toString())) {
          return;
        }
      }
      const userSettings = await SettingsRepository.findByUserId(userId);
      if (userSettings?.privacy?.readReceipts === false) {
        return;
      }

      // ==========================================
      // 🔥 RATE LIMIT CHECK
      // ==========================================
      const isAllowed = await CacheService.checkSocketSeenLimit(userId);
      if (!isAllowed) {
        logger.warn(`🛑 Rate limit blocked socket SEEN spam from user: ${userId}`);
        return; // Silent drop, ignore the spam without crashing
      }

      // ==========================================
      // 🔥 TEACHER FIX 1: REDIS DEBOUNCING
      // Lock DB writes for 2 seconds per chat to prevent scroll spam!
      // ==========================================
      const shouldUpdateDb = await CacheService.setSeenDebounceLock(userId, targetId);

      // ==========================================
      // 🔥 DATABASE UPDATES (All Phases Supported)
      // ==========================================
      
      if (shouldUpdateDb) {
        if (messageId) {
          // NEW LOGIC: Single message marked as seen (Matches our new Controller)
          await MessageService.markSeen(messageId, { _id: userId });
        } else if (targetId) {
          // EXISTING LOGIC PRESERVED: Bulk update all messages in a chat/group
          await MessageService.markAsRead(targetId, userId);
        }
      }

      // ==========================================
      // 🔥 REAL-TIME BROADCAST
      // ==========================================
      
      // 🔥 ARCHITECTURE FIX: Standardized global room naming using the raw ObjectId
      const room = targetId.toString();

      // Broadcast to the room that the message(s) were read (HAPPENS EVERY TIME!)
      socket.to(room).emit(SOCKET_EVENTS.MESSAGE_SEEN, { 
        userId, 
        targetId, 
        messageId 
      });

      // Also notify direct chat participants' personal rooms so sidebar ChatItem ticks update live
      try {
        const chat = await ChatRepository.findChatById(room);
        if (chat?.participants) {
          chat.participants.forEach((p) => {
            const pId = (p.userId?._id || p.userId || p)?.toString();
            if (pId && pId !== userId.toString()) {
              io.to(`user_${pId}`).emit(SOCKET_EVENTS.MESSAGE_SEEN, {
                userId,
                targetId: room,
                messageId,
              });
            }
          });
        }
      } catch {
        // Non-blocking fallback: room broadcast already succeeded
      }

      // Keep logs clean by only logging the actual DB hits
      if (shouldUpdateDb) {
        logger.info(`👀 User ${userId} marked messages as seen in room ${room}`);
      }

    } catch (error) {
      // 🔥 UPDATED: Now routes errors to your central logger instead of the console
      logger.error(`❌ Seen Handler Error: ${error.message || String(error)}`);
    }
  });
};

module.exports = seenHandler;