/**
 * @file groupEmitters.js
 * @description Dedicated Socket.io emitters for the Group Module.
 * Maps 1-to-1 with the Group Events to broadcast real-time updates to connected clients.
 */

const socketHelpers = require("./socketHelpers");
const { SOCKET_EVENTS } = require("../../constants");
const logger = require("../../config/loggerConfig");

const GroupEmitters = {
  // ==========================================
  // 🔥 PHASE 1: Core Group Operations
  // ==========================================

  emitGroupCreated: (groupId, payload) => {
    logger.info(`📡 Broadcasting NEW group created to room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_CREATED, payload);
  },

  emitGroupUpdated: (groupId, payload) => {
    logger.info(`📡 Broadcasting UPDATED group details in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_UPDATED, payload);
  },

  emitGroupDeleted: (groupId, payload) => {
    logger.info(`📡 Broadcasting DELETED group in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_DELETED, payload);
  },

  emitGroupSettingsUpdated: (groupId, payload) => {
    logger.info(`📡 Broadcasting SETTINGS UPDATED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_SETTINGS_UPDATED, payload);
  },
  
  // ==========================================
  // 🔥 PHASE 2: Member & Role Management
  // ==========================================

  emitMemberAdded: (groupId, payload) => {
    logger.info(`📡 Broadcasting MEMBER ADDED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_MEMBER_ADDED, payload);
  },

  emitMemberRemoved: (groupId, payload) => {
    logger.info(`📡 Broadcasting MEMBER REMOVED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_MEMBER_REMOVED, payload);
  },

  emitMemberLeft: (groupId, payload) => {
    logger.info(`📡 Broadcasting MEMBER LEFT in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_MEMBER_LEFT, payload);
  },

  // 🔥 RENAMED: Matches teacher's exact emitOwnershipTransferred
  emitOwnershipTransferred: (groupId, payload) => {
    logger.info(`📡 Broadcasting OWNERSHIP TRANSFERRED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_OWNER_CHANGED, payload);
  },

  // 🔥 ADDED: Matches teacher's exact emitAdminPromoted
  emitAdminPromoted: (groupId, payload) => {
    logger.info(`📡 Broadcasting ADMIN PROMOTED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_ADMIN_ADDED, payload);
  },

  // 🔥 ADDED: The logical counterpart to Admin Promoted
  emitAdminDemoted: (groupId, payload) => {
    logger.info(`📡 Broadcasting ADMIN DEMOTED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_ADMIN_REMOVED, payload);
  },

  // ==========================================
  // 🔥 PHASE 3: Private Group Join Requests
  // ==========================================

  emitJoinRequestReceived: (groupId, payload) => {
    logger.info(`📡 Broadcasting JOIN REQUEST RECEIVED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_JOIN_REQUEST_RECEIVED, payload);
  },

  emitJoinRequestApproved: (groupId, payload) => {
    logger.info(`📡 Broadcasting JOIN REQUEST APPROVED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_JOIN_APPROVED, payload);
  },

  emitJoinRequestRejected: (groupId, payload) => {
    logger.info(`📡 Broadcasting JOIN REQUEST REJECTED in room: ${groupId}`);
    socketHelpers.emitToRoom(groupId.toString(), SOCKET_EVENTS.GROUP_JOIN_REJECTED, payload);
  }
};

module.exports = GroupEmitters;