const logger = require("../../config/loggerConfig");

const chatRooms = {
  
  joinDirectChat: (socket, chatId) => {
    if (!socket || !chatId) return;
    const room = chatId.toString();
    // 🔥 TEACHER FIX: Prevent duplicate joins
    if (!socket.rooms.has(room)) {
      socket.join(room);
    }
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
   * Includes safety checks to prevent Socket.IO crashes.
   */
  joinChat: (socket, chatId) => {
    if (!socket || !chatId) {
      logger.warn("joinChat failed: Missing socket or chatId");
      return;
    }
    const room = chatId.toString();
    
    // 🔥 TEACHER FIX: Prevent duplicate joins
    if (!socket.rooms.has(room)) {
      socket.join(room);
      logger.info(`🔌 Socket ${socket.id} joined chat room: ${room}`);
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