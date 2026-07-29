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
  // 🔥 PHASE 1: Core Messaging
  // ==========================================

  emitNewMessage: (targetId, messageData) => {
    logger.info(`📡 Broadcasting NEW message to room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_RECEIVED, messageData);
  },

  emitMessageEdited: (targetId, payload) => {
    logger.info(`📡 Broadcasting EDITED message in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_EDITED, payload);
  },

  emitMessageDeleted: (targetId, payload) => {
    logger.info(`📡 Broadcasting DELETED message in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_DELETED, payload);
  },

  // ==========================================
  // 🔥 PHASE 1 & 2: Tracking & Status
  // ==========================================

  emitMessageDelivered: (targetId, payload) => {
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_DELIVERED, payload);
  },

  emitMessageSeen: (targetId, payload) => {
    logger.info(`📡 Broadcasting SEEN double-ticks in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_SEEN, payload);
  },

  // ==========================================
  // 🔥 PHASE 2: Interactions (Reactions & Stars)
  // ==========================================

  emitMessageReaction: (targetId, payload) => {
    logger.info(`📡 Broadcasting REACTION ADDED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_REACTION, payload);
  },

  emitMessageReactionRemoved: (targetId, payload) => {
    logger.info(`📡 Broadcasting REACTION REMOVED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_REACTION_REMOVED, payload);
  },

  emitMessageStarred: (targetId, payload) => {
    logger.info(`📡 Broadcasting STARRED message status in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_STARRED, payload);
  },

  // ==========================================
  // 🔥 PHASE 2 & 3: Advanced Media & Mentions
  // ==========================================

  emitMessageMention: (targetId, payload) => {
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_MENTION, payload);
  },

  emitMessagePinned: (targetId, payload) => {
    logger.info(`📡 Broadcasting PINNED message in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.MESSAGE_PINNED, payload);
  },

  // ==========================================
  // 🔥 NEW: Chat Container Socket Emitters
  // Required to handle the events dispatched by chatEvents.js without crashing
  // ==========================================

  emitChatCreated: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT CREATED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_CREATED, payload);
  },

  emitChatUpdated: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT UPDATED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_UPDATED, payload);
  },

  emitChatArchived: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT ARCHIVED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_ARCHIVED, payload);
  },

  emitChatMuted: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT MUTED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_MUTED, payload);
  },

  emitChatPinned: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT PINNED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_PINNED, payload);
  },

  emitChatDeleted: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT DELETED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_DELETED, payload);
  },

  emitChatRestored: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT RESTORED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_RESTORED, payload);
  },

  emitChatCleared: (targetId, payload) => {
    logger.info(`📡 Broadcasting CHAT CLEARED in room: ${targetId}`);
    socketHelpers.emitToRoom(targetId.toString(), SOCKET_EVENTS.CHAT_CLEARED, payload);
  }
};

module.exports = MessageEmitters;