const chatRooms = require("../rooms/chatRooms");
const groupRooms = require("../rooms/groupRooms");
const MessageService = require("../../services/messageService");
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
  
  socket.on(SOCKET_EVENTS.JOIN_ACTIVE_CHATS, async (chatIds, groupIds) => {
    try {
      if (chatIds && Array.isArray(chatIds)) {
        await Promise.all(
          chatIds.map(async (id) => {
            try {
              await chatRooms.joinChat(socket, id);
            } catch (err) {
              logger.error(`❌ Error joining chat room ${id}: ${err.message}`);
            }
          })
        );
      }
      
      // Kept for backward compatibility if older frontend components still send raw group IDs
      if (groupIds && Array.isArray(groupIds)) {
        await Promise.all(
          groupIds.map(async (id) => {
            try {
              await groupRooms.joinGroup(socket, id);
            } catch (err) {
              logger.error(`❌ Error joining legacy group room ${id}: ${err.message}`);
            }
          })
        );
      }
    } catch (error) {
      logger.error(`❌ Socket join_active_chats error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.LEAVE_ACTIVE_CHATS, (chatIds, groupIds) => {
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

  socket.on(SOCKET_EVENTS.MESSAGE_DELIVERED, async (payload) => {
    const userId = socket.user?.userId || socket.user?._id;
    if (!payload?.targetId || !userId) return;
    try {
      const targetId = payload.targetId.toString();
      if (payload.messageId) {
        const updated = await MessageService.markDelivered(payload.messageId, userId);
        if (updated?.sender) {
          io.to(`user_${updated.sender.toString()}`).emit(SOCKET_EVENTS.MESSAGE_DELIVERED, {
            ...payload,
            targetId,
          });
        }
      }
      socket.to(targetId).emit(SOCKET_EVENTS.MESSAGE_DELIVERED, {
        ...payload,
        targetId,
      });
    } catch (error) {
      logger.error(`❌ Socket Delivery Ack Error: ${error.message}`);
    }
  });

  // Note: SOCKET_EVENTS.MESSAGE_SEEN is authoritatively handled by seenHandler.js
  // (with Redis debouncing, rate limiting, DB updates, and broadcast)
  // Note: SOCKET_EVENTS.TYPING_START and TYPING_STOP are authoritatively handled by typingHandler.js
  // (with Redis debouncing, rate limiting, and room broadcast)

  // ==========================================
  // 🔥 PHASE 3: FAST-PATH MESSAGING (Preserved Exactly)
  // ==========================================
  
  socket.on(SOCKET_EVENTS.MESSAGE_SEND, async (payload) => {
    try {
      if (payload && payload.content) {
        
        const userId = socket.user._id || socket.user.userId;

        // Teacher's Fix: Prevent Sender Impersonation
        const securePayload = {
          ...payload,
          sender: userId 
        };

        await MessageService.sendMessage(securePayload);
      }
    } catch (error) {
      logger.error(`❌ Socket Message Send Error: ${error.message}`);
      // 🔥 Now using the global constant!
      socket.emit(SOCKET_EVENTS.MESSAGE_ERROR, { error: "Failed to send message via socket" });
    }
  });

  // ==========================================
  // 🔥 MUTATIONS & INTERACTIONS RELAY (Preserved Exactly)
  // ==========================================

  socket.on(SOCKET_EVENTS.MESSAGE_RECEIVED, (payload) => {
    if (!payload?.targetId || !socket.rooms.has(payload.targetId.toString())) return;
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_RECEIVED, payload);
    } catch (error) {
      logger.error(`❌ Socket Received Ack Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_EDITED, (payload) => {
    if (!payload?.targetId || !socket.rooms.has(payload.targetId.toString())) return;
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_EDITED, payload);
    } catch (error) {
      logger.error(`❌ Socket Edit Relay Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_DELETED, (payload) => {
    if (!payload?.targetId || !socket.rooms.has(payload.targetId.toString())) return;
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_DELETED, payload);
    } catch (error) {
      logger.error(`❌ Socket Delete Relay Error: ${error.message}`);
    }
  });

  socket.on(SOCKET_EVENTS.MESSAGE_REACTION, (payload) => {
    if (!payload?.targetId || !socket.rooms.has(payload.targetId.toString())) return;
    try {
      socket.to(payload.targetId.toString()).emit(SOCKET_EVENTS.MESSAGE_REACTION, payload);
    } catch (error) {
      logger.error(`❌ Socket Reaction Relay Error: ${error.message}`);
    }
  });
};

module.exports = messageHandler;