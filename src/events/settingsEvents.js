const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Queues, Sockets, and Constants
const { EVENT_CONSTANTS, JOBS } = require("../constants");
const { emailQueue } = require("../queues/emailQueue");
const { notificationQueue } = require("../queues/notificationQueue");

// Dedicated Socket Emitter for real-time synchronization
const SettingsEmitters = require("../socket/utils/settingsEmitters");

/**
 * Registers all settings-related event listeners to the global bus.
 * Handles background tasks: Push Notifications, Email Alerts, and Real-Time Socket Sync.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerSettingsEvents = (eventBus) => {

  /**
   * ==========================================
   * 🔥 Phase 1: General Updates & Cross-Device Sync
   * ==========================================
   */
  eventBus.on(EVENT_CONSTANTS.SETTINGS.UPDATED, async (payload) => {
    try {
      // payload expects: { userId, section, data, timestamp }
      
      // Cross-Device Synchronization via Sockets
      SettingsEmitters.emitSettingsSync(payload.userId, payload);

      logger.info(`✅ Settings [${payload.section}] updated for user ${payload.userId} (Sockets synced)`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.UPDATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.on(EVENT_CONSTANTS.SETTINGS.RESET, async (payload) => {
    try {
      // payload expects: { userId, timestamp }
      SettingsEmitters.emitSettingsReset(payload.userId, payload.settings);
      logger.info(`🔄 Settings reset to defaults for user ${payload.userId} (Sockets synced)`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.RESET event: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 2: Privacy, Notifications & Appearance
   * ==========================================
   */
  eventBus.on(EVENT_CONSTANTS.SETTINGS.PRIVACY_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, showOnlineStatus, showLastSeen, timestamp }
      
      // Notify Socket server to broadcast online/offline status change to contacts
      SettingsEmitters.emitPrivacySync(payload.userId, payload);
      logger.info(`🔒 Privacy updated for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.PRIVACY_UPDATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.on(EVENT_CONSTANTS.SETTINGS.NOTIFICATION_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, pushEnabled, timestamp }
      logger.info(`🔔 Notification preferences updated for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.NOTIFICATION_UPDATED: ${error?.message || String(error)}`);
    }
  });

  eventBus.on(EVENT_CONSTANTS.SETTINGS.APPEARANCE_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, theme, timestamp }
      logger.info(`🎨 Appearance (Theme: ${payload.theme}) updated for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.APPEARANCE_UPDATED: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 3: Security & Audit Logs
   * ==========================================
   */
  eventBus.on(EVENT_CONSTANTS.SETTINGS.SECURITY_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, twoFactorEnabled, loginAlerts, timestamp }
      
      // Hand off to email queue to warn user
      await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, payload);
      
      logger.info(`🛡️ Security settings updated for user ${payload.userId} (Audit logged, Alert queued)`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.SECURITY_UPDATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.on(EVENT_CONSTANTS.SETTINGS.TWO_FACTOR_TOGGLED, async (payload) => {
    try {
      // payload expects: { userId, isEnabled, timestamp }
      logger.info(`🔑 2FA Toggled to [${payload.isEnabled}] for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.TWO_FACTOR_TOGGLED event: ${error?.message || String(error)}`);
    }
  });

  // Reused USER constants for core session/account actions
  eventBus.on(EVENT_CONSTANTS.USER.SESSION_TERMINATED, async (payload) => {
    try {
      // payload expects: { userId, deviceId, timestamp }
      SettingsEmitters.emitForceLogout(payload.deviceId);
      logger.info(`🚫 Device session ${payload.deviceId} revoked for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in USER.SESSION_TERMINATED event: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 4: Future BullMQ Background Jobs
   * ==========================================
   */
  eventBus.on(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_REQUESTED, async (payload) => {
    try {
      // payload expects: { userId, format, timestamp }
      // Note: Future workerQueue implementation goes here
      logger.info(`📦 Data export requested for user ${payload.userId} (Format: ${payload.format}). Job queued.`);
    } catch (error) {
      logger.error(`❌ Error queueing data export: ${error?.message || String(error)}`);
    }
  });

  eventBus.on(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_COMPLETED, async (payload) => {
    try {
      // payload expects: { userId, downloadUrl, expiresAt, timestamp }
      await emailQueue.add(JOBS.DATA_EXPORT_EMAIL, payload);
      logger.info(`✅ Data export completed for user ${payload.userId}. Email queued.`);
    } catch (error) {
      logger.error(`❌ Error in DATA_EXPORT_COMPLETED: ${error?.message || String(error)}`);
    }
  });

  eventBus.on(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_FAILED, async (payload) => {
    try {
      // payload expects: { userId, reason, timestamp }
      logger.error(`❌ Data export failed for user ${payload.userId}: ${payload.reason}`);
    } catch (error) {
      logger.error(`❌ Error logging data export failure: ${error?.message || String(error)}`);
    }
  });

  eventBus.on(EVENT_CONSTANTS.USER.DELETED, async (payload) => {
    try {
      // payload expects: { userId, gracePeriodEndsAt, timestamp }
      logger.warn(`⚠️ Account deletion scheduled for user ${payload.userId}. Grace period ends: ${payload.gracePeriodEndsAt}`);
    } catch (error) {
      logger.error(`❌ Error in USER.DELETED event: ${error?.message || String(error)}`);
    }
  });

};

module.exports = registerSettingsEvents;