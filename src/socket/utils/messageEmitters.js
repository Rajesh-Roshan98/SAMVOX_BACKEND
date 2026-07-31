/**
 * @file messageEmitters.js
 * @description Dedicated Socket.io emitters for the Message Module.
 * Maps 1-to-1 with the REST Controller functions to broadcast real-time updates to connected clients.
 */

const socketHelpers = require("./socketHelpers");
const { SOCKET_EVENTS } = require("../../constants");
const logger = require("../../config/loggerConfig");

const MessageEmitters = {
  // ==========================================
  // 🔥 PHASE 1: Core Messaging (LOGS DOWNGRADED TO DEBUG - High Volume)
  // ==========================================

  emitNewMessage: (targetId, messageData) => {
    if (!targetId) return; // 🔥 TEACHER FIX: Validate before .toString() to prevent crashes
    logger.debug(`📡 Broadcasting NEW message to room: ${targetId}`); // 🔥 TEACHER FIX: Debug level to prevent log flooding
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_RECEIVED, messageData);
  },

  emitMessageEdited: (targetId, payload) => {
    if (!targetId) return;
    logger.debug(`📡 Broadcasting EDITED message in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_EDITED, payload);
  },

  emitMessageDeleted: (targetId, payload) => {
    if (!targetId) return;
    logger.debug(`📡 Broadcasting DELETED message in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_DELETED, payload);
  },

  // ==========================================
  // 🔥 PHASE 1 & 2: Tracking & Status (LOGS REMOVED - High Noise)
  // ==========================================

  emitMessageDelivered: (targetId, payload) => {
    if (!targetId) return;
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_DELIVERED, payload);
  },

  emitMessageSeen: (targetId, payload) => {
    if (!targetId) return;
    // 🔥 TEACHER FIX: Log removed to prevent noisy terminal during scrolling/reading
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_SEEN, payload);
  },

  // ==========================================
  // 🔥 PHASE 2: Interactions (LOGS REMOVED - High Noise)
  // ==========================================

  emitMessageReaction: (targetId, payload) => {
    if (!targetId) return;
    // 🔥 TEACHER FIX: Log removed. Reactions happen frequently and clutter logs.
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_REACTION, payload);
  },

  emitMessageReactionRemoved: (targetId, payload) => {
    if (!targetId) return;
    // 🔥 TEACHER FIX: Log removed.
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_REACTION_REMOVED, payload);
  },

  emitMessageStarred: (targetId, payload) => {
    if (!targetId) return;
    // 🔥 TEACHER FIX: Log removed.
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_STARRED, payload);
  },

  // ==========================================
  // 🔥 PHASE 2 & 3: Advanced Media & Mentions
  // ==========================================

  emitMessageMention: (targetId, payload) => {
    if (!targetId) return;
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_MENTION, payload);
  },

  emitMessagePinned: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting PINNED message in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_PINNED, payload);
  },

  // ==========================================
  // 🔥 NEW: Chat Container Socket Emitters (LOGS KEPT - Rare Actions)
  // Required to handle the events dispatched by chatEvents.js without crashing
  // ==========================================

  emitChatCreated: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT CREATED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_CREATED, payload);
  },

  emitChatUpdated: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT UPDATED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_UPDATED, payload);
  },

  emitChatArchived: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT ARCHIVED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_ARCHIVED, payload);
  },

  emitChatMuted: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT MUTED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_MUTED, payload);
  },

  emitChatPinned: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT PINNED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_PINNED, payload);
  },

  emitChatDeleted: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT DELETED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_DELETED, payload);
  },

  emitChatRestored: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT RESTORED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_RESTORED, payload);
  },

  emitChatCleared: (targetId, payload) => {
    if (!targetId) return;
    logger.info(`📡 Broadcasting CHAT CLEARED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_CLEARED, payload);
  }
};

module.exports = MessageEmitters;