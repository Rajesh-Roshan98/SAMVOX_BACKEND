const chatRooms = require("../rooms/chatRooms");
const groupRooms = require("../rooms/groupRooms");
const MessageService = require("../../services/messageService");
const CacheService = require("../../services/cacheService"); // 🔥 ADDED: Imported CacheService for rate limiting
const { SOCKET_EVENTS } = require("../../constants");
const logger = require("../../config/loggerConfig");

/**
 * Handles incoming Socket.io events from the frontend specifically for messaging.
 * Note: Heavy mutations (Edit, Delete, React, Star) are routed through the REST API,
 * which then broadcasts the results via eventBus. This file handles rapid client-side acks.
 */
const messageHandler = (io, socket) => {
  
  // ==========================================
  // 🔥 ROOM MANAGEMENT (Existing Logic Preserved)
  // ==========================================
  
  // Frontend emits this when the user opens the app to subscribe to their active chats
  socket.on("join_active_chats", (chatIds, groupIds) => {
    if (chatIds && Array.isArray(chatIds)) {
      chatIds.forEach(id => chatRooms.joinDirectChat(socket, id));
      logger.info(`🔌 Socket ${socket.id} joined direct chats: ${chatIds.length}`);
    }
    
    if (groupIds && Array.isArray(groupIds)) {
      groupIds.forEach(id => groupRooms.joinGroup(socket, id));
      logger.info(`🔌 Socket ${socket.id} joined groups: ${groupIds.length}`);
    }
  });

  // Frontend emits this when a user leaves a chat screen to save memory
  socket.on("leave_active_chats", (chatIds, groupIds) => {
    if (chatIds && Array.isArray(chatIds)) {
      chatIds.forEach(id => socket.leave(id.toString()));
    }
    if (groupIds && Array.isArray(groupIds)) {
      groupIds.forEach(id => socket.leave(id.toString()));
    }
  });

  // ==========================================
  // 🔥 ALL PHASES: REAL-TIME STATUS ACKNOWLEDGMENTS
  // ==========================================

  /**
   * Phase 1: Delivery Receipts
   * Emitted by the frontend automatically when a message arrives on the user's device.
   * We broadcast it straight back to the sender so they see the "Double Tick".
   */
  socket.on(SOCKET_EVENTS.MESSAGE_DELIVERED, (payload) => {
    try {
      // payload expects: { messageId, targetId, userId }
      // Broadcast to everyone in the room EXCEPT the person who just received it
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_DELIVERED, payload);
    } catch (error) {
      logger.error(`❌ Socket Delivery Ack Error: ${error.message}`);
    }
  });

  // ==========================================
  // 🔥 PHASE 3: FAST-PATH MESSAGING (Optional/Fallback)
  // ==========================================
  
  /**
   * While your React app will mostly use the REST API (POST /api/v1/messages) to send messages
   * (especially for attachments/media), some teachers/architectures prefer sending pure TEXT
   * messages directly over WebSockets for maximum speed. This acts as that fallback.
   */
  socket.on(SOCKET_EVENTS.MESSAGE_SEND, async (payload) => {
    try {
      if (payload && payload.content) {
        
        const userId = socket.user._id || socket.user.userId;

        // ==========================================
        // 🔥 CLEAN ARCHITECTURE: RATE LIMIT CHECK
        // ==========================================
        const isAllowed = await CacheService.checkSocketMessageLimit(userId);
        
        if (!isAllowed) {
          logger.warn(`🛑 Rate limit blocked socket message from user: ${userId}`);
          socket.emit("message:error", { 
            error: "You are sending messages too quickly. Please slow down.", 
            errorCode: "SYS_002" 
          });
          return; // ⛔ STOP EXECUTION HERE to prevent DB spam
        }

        // ==========================================
        // 🔥 TEACHER'S FIX: PREVENT SENDER IMPERSONATION
        // ==========================================
        // We completely ignore payload.sender from the frontend.
        // Instead, we inject the verified ID from the authenticated socket middleware.
        const securePayload = {
          ...payload,
          sender: userId 
        };

        // Passes the SECURE payload straight into the MessageService we just perfected
        await MessageService.sendMessage(securePayload);
        // The Service handles the DB save, Cache clear, and eventBus emission automatically!
      }
    } catch (error) {
      logger.error(`❌ Socket Message Send Error: ${error.message}`);
      // Notify the sender that their socket message failed
      socket.emit("message:error", { error: "Failed to send message via socket" });
    }
  });

  // ==========================================
  // 🔥 ADDED: MUTATIONS & INTERACTIONS RELAY
  // ==========================================

  socket.on(SOCKET_EVENTS.MESSAGE_RECEIVED, (payload) => {
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_RECEIVED, payload);
    } catch (error) {
      logger.error(`❌ Socket Received Ack Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_EDITED, (payload) => {
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_EDITED, payload);
    } catch (error) {
      logger.error(`❌ Socket Edit Relay Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_DELETED, (payload) => {
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_DELETED, payload);
    } catch (error) {
      logger.error(`❌ Socket Delete Relay Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_REACTION, (payload) => {
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_REACTION, payload);
    } catch (error) {
      logger.error(`❌ Socket Reaction Relay Error: ${error.message}`);
    }
  });

};

module.exports = messageHandler;