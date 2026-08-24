/**
 * @file settingsEmitters.js
 * @description Dedicated Socket.io emitters for the Settings Module.
 * Maps 1-to-1 with the REST Controller/Events to broadcast real-time updates to connected clients.
 */

const socketHelpers = require("./socketHelpers");
const { SOCKET_EVENTS } = require("../../constants");
const logger = require("../../config/loggerConfig");

const SettingsEmitters = {
  // ==========================================
  // 🔥 Phase 1: Settings Synchronization
  // ==========================================

  emitSettingsSync: (userId, payload) => {
    if (!userId) return;
    logger.info(`📡 Broadcasting SETTINGS SYNC to user: ${userId}`);
    // 🔥 Uses teacher's centralized emitToUser (Targets room: user_${userId})
    socketHelpers.emitToUser(userId, SOCKET_EVENTS?.SETTINGS?.SYNC || "settings:sync", payload);
  },

  emitSettingsReset: (userId, defaultSettings = null) => {
    if (!userId) return;
    const payload = {
      userId: userId.toString(),
      settings: defaultSettings,
      timestamp: new Date().toISOString(),
    };
    logger.info(`📡 Broadcasting SETTINGS RESET to user: ${userId}`);
    socketHelpers.emitToUser(userId, SOCKET_EVENTS?.SETTINGS?.RESET || "settings:reset", payload);
  },

  // ==========================================
  // 🔥 Phase 2: Privacy & Presence
  // ==========================================

  emitPrivacySync: (userId, payload) => {
    if (!userId) return;
    logger.info(`📡 Broadcasting PRIVACY SYNC to user: ${userId}`);
    socketHelpers.emitToUser(userId, SOCKET_EVENTS?.SETTINGS?.PRIVACY_UPDATED || "settings:privacy_updated", payload);
  },
  
};

module.exports = SettingsEmitters;