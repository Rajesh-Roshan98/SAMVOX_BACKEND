const mongoose = require("mongoose");
const logger = require("../../config/loggerConfig");
const ChatRepository = require("../../repositories/chatRepository");
const AccessControl = require("../../permissions/accessControl");

const chatRooms = {
  
  joinDirectChat: async (socket, chatId) => {
    return await chatRooms.joinChat(socket, chatId);
  },
  leaveDirectChat: (socket, chatId) => {
    if (!socket || !chatId) return;
    const room = chatId.toString();
    // Symmetrical fix for leaving rooms
    if (socket.rooms.has(room)) {
      socket.leave(room);
    }
  },

  // ==========================================
  // 🔥 NEW: Unified Chat Rooms & Enterprise Upgrades
  // ==========================================
  
  /**
   * Universal join function for both Direct and Group chats.
   * Enforces participant authorization before allowing room join.
   */
  joinChat: async (socket, chatId) => {
    if (!socket || !chatId) {
      logger.warn("joinChat failed: Missing socket or chatId");
      return false;
    }

    const userId = (socket.userId || socket.user?._id || socket.user?.userId)?.toString();
    if (!userId) {
      logger.warn(`joinChat rejected: Unauthenticated socket ${socket.id}`);
      return false;
    }

    if (!mongoose.Types.ObjectId.isValid(chatId)) {
      logger.warn(`joinChat rejected: Invalid chatId ${chatId} from socket ${socket.id}`);
      return false;
    }

    try {
      const chat = await ChatRepository.findChatById(chatId);
      if (!chat) {
        logger.warn(`joinChat rejected: Chat ${chatId} not found for socket ${socket.id}`);
        socket.emit("chat_error", { message: "Chat not found or access denied", code: "CHAT_006" });
        return false;
      }

      const isParticipant = AccessControl.isChatParticipant(chat, userId);
      if (!isParticipant) {
        logger.warn(`🛑 BOLA BLOCKED: Socket ${socket.id} (User: ${userId}) attempted unauthorized join to chat room ${chatId}`);
        socket.emit("chat_error", { message: "Unauthorized to join this chat room", code: "CHAT_006" });
        return false;
      }

      const room = chatId.toString();
      // Prevent duplicate joins
      if (!socket.rooms.has(room)) {
        socket.join(room);
        logger.info(`🔌 Socket ${socket.id} (User: ${userId}) joined chat room: ${room}`);
      }
      return true;
    } catch (error) {
      logger.error(`❌ Socket joinChat authorization error for chat ${chatId}: ${error.message}`);
      return false;
    }
  },

  /**
   * Universal leave function for both Direct and Group chats.
   */
  leaveChat: (socket, chatId) => {
    if (!socket || !chatId) {
      logger.warn("leaveChat failed: Missing socket or chatId");
      return;
    }
    const room = chatId.toString();
    
    // Symmetrical fix for leaving rooms
    if (socket.rooms.has(room)) {
      socket.leave(room);
      logger.info(`🔌 Socket ${socket.id} left chat room: ${room}`);
    }
  }
};

module.exports = chatRooms;