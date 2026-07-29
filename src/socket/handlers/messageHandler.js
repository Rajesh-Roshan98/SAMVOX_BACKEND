const chatRooms = require("../rooms/chatRooms");
const groupRooms = require("../rooms/groupRooms");
const MessageService = require("../../services/messageService");
const CacheService = require("../../services/cacheService");
const { SOCKET_EVENTS } = require("../../constants");
const logger = require("../../config/loggerConfig");

/**
 * Handles incoming Socket.io events from the frontend specifically for messaging.
 * Note: Heavy mutations (Edit, Delete, React, Star) are routed through the REST API,
 * which then broadcasts the results via eventBus. This file handles rapid client-side acks.
 */
const messageHandler = (io, socket) => {
  
  // ==========================================
  // 🔥 ROOM MANAGEMENT (Upgraded for Unified Chat Containers)
  // ==========================================
  
  socket.on("join_active_chats", (chatIds, groupIds) => {
    if (chatIds && Array.isArray(chatIds)) {
      // 🔥 UPGRADED: Uses the unified `joinChat` we just built to handle Direct & Group Chat containers securely
      chatIds.forEach(id => chatRooms.joinChat(socket, id));
    }
    
    // Kept for backward compatibility if older frontend components still send raw group IDs
    if (groupIds && Array.isArray(groupIds)) {
      groupIds.forEach(id => groupRooms.joinGroup(socket, id));
      logger.info(`🔌 Socket ${socket.id} joined legacy groups: ${groupIds.length}`);
    }
  });

  socket.on("leave_active_chats", (chatIds, groupIds) => {
    if (chatIds && Array.isArray(chatIds)) {
      // 🔥 UPGRADED: Uses the unified `leaveChat` for the new safety null-checks
      chatIds.forEach(id => chatRooms.leaveChat(socket, id));
    }
    if (groupIds && Array.isArray(groupIds)) {
      groupIds.forEach(id => socket.leave(id.toString()));
    }
  });

  // ==========================================
  // 🔥 ALL PHASES: REAL-TIME STATUS ACKNOWLEDGMENTS
  // ==========================================

  socket.on(SOCKET_EVENTS.MESSAGE_DELIVERED, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_DELIVERED, payload);
    } catch (error) {
      logger.error(`❌ Socket Delivery Ack Error: ${error.message}`);
    }
  });

  // 🔥 NEW: Added missing Phase 1 feature -> "Seen / Blue Ticks" relay
  socket.on(SOCKET_EVENTS.MESSAGE_SEEN, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_SEEN, payload);
    } catch (error) {
      logger.error(`❌ Socket Seen Ack Error: ${error.message}`);
    }
  });

  // 🔥 NEW: Added missing real-time UI typing indicators
  socket.on(SOCKET_EVENTS.TYPING_START, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.TYPING_START, payload);
    } catch (error) {
      logger.error(`❌ Socket Typing Start Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.TYPING_END, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.TYPING_END, payload);
    } catch (error) {
      logger.error(`❌ Socket Typing End Error: ${error.message}`);
    }
  });

  // ==========================================
  // 🔥 PHASE 3: FAST-PATH MESSAGING (Preserved Exactly)
  // ==========================================
  
  socket.on(SOCKET_EVENTS.MESSAGE_SEND, async (payload) => {
    try {
      if (payload && payload.content) {
        
        const userId = socket.user._id || socket.user.userId;

        // Clean Architecture: Rate Limit Check
        const isAllowed = await CacheService.checkSocketMessageLimit(userId);
        
        if (!isAllowed) {
          logger.warn(`🛑 Rate limit blocked socket message from user: ${userId}`);
          socket.emit("message:error", { 
            error: "You are sending messages too quickly. Please slow down.", 
            errorCode: "SYS_002" 
          });
          return; // ⛔ STOP EXECUTION HERE to prevent DB spam
        }

        // Teacher's Fix: Prevent Sender Impersonation
        const securePayload = {
          ...payload,
          sender: userId 
        };

        await MessageService.sendMessage(securePayload);
      }
    } catch (error) {
      logger.error(`❌ Socket Message Send Error: ${error.message}`);
      socket.emit("message:error", { error: "Failed to send message via socket" });
    }
  });

  // ==========================================
  // 🔥 MUTATIONS & INTERACTIONS RELAY (Preserved Exactly)
  // ==========================================

  socket.on(SOCKET_EVENTS.MESSAGE_RECEIVED, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_RECEIVED, payload);
    } catch (error) {
      logger.error(`❌ Socket Received Ack Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_EDITED, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_EDITED, payload);
    } catch (error) {
      logger.error(`❌ Socket Edit Relay Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_DELETED, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_DELETED, payload);
    } catch (error) {
      logger.error(`❌ Socket Delete Relay Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_REACTION, (payload) => {
    if (!payload?.targetId) return; // 🔥 NEW: Protection against malformed packets
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_REACTION, payload);
    } catch (error) {
      logger.error(`❌ Socket Reaction Relay Error: ${error.message}`);
    }
  });
};

module.exports = messageHandler;