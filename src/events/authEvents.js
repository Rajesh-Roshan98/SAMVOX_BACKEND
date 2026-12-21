const logger = require("../config/loggerConfig");
const UserRepository = require("../repositories/userRepository");
const SettingsRepository = require("../repositories/settingsRepository");

// 🔥 Enterprise Upgrades: Using Queues and Constants
const { emailQueue } = require("../queues/emailQueue");
const { notificationQueue } = require("../queues/notificationQueue");
const { EVENT_CONSTANTS, JOBS } = require("../constants");

/**
 * Registers all authentication-related event listeners to the global bus.
 * Handles background tasks like welcome emails, OTP delivery, password alert notifications,
 * and 30-day account deletion & restoration lifecycle events.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerAuthEvents = (eventBus) => {

  /**
   * ==========================================
   * 🔥 Phase 1: Registration & Authentication Lifecycle
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.REGISTERED, async (payload) => {
    try {
      // payload expects: { userId, email, name }
      logger.info(`✅ AUTH.REGISTERED event processed (pending verification) for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.REGISTERED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.EMAIL_VERIFIED, async (payload) => {
    try {
      // payload expects: { userId, email, name }

      // Queue welcome email only after email ownership is confirmed and account is activated
      if (payload.email && JOBS.WELCOME_EMAIL) {
        await emailQueue.add(JOBS.WELCOME_EMAIL, {
          email: payload.email,
          name: payload.name,
          userId: payload.userId,
          authProvider: payload.authProvider,
          isOAuth: payload.isOAuth,
        });
      }

      logger.info(`🎉 AUTH.EMAIL_VERIFIED event processed for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.EMAIL_VERIFIED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.LOGGED_IN, async (payload) => {
    try {
      // payload expects: { userId, email, name, deviceName, ipAddress, location, isNewDevice, skipLoginAlert }
      if (!payload?.skipLoginAlert && !payload?.isNewUser && payload?.userId && JOBS.SECURITY_ALERT_EMAIL) {
        const [user, settings] = await Promise.all([
          payload.email
            ? Promise.resolve({ email: payload.email, name: payload.name })
            : UserRepository.findById(payload.userId),
          SettingsRepository.findByUserId(payload.userId),
        ]);

        const loginAlertsEnabled = settings?.security?.loginAlerts !== false;
        const deviceNotificationsEnabled = settings?.security?.deviceNotifications !== false;
        const shouldSendAlert = Boolean(
          user?.email && (loginAlertsEnabled || (payload.isNewDevice && deviceNotificationsEnabled))
        );

        if (shouldSendAlert) {
          await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
            email: user.email,
            name: user.name || "User",
            action: payload.isNewDevice ? "NEW_DEVICE_LOGIN" : "NEW_LOGIN",
            deviceName: payload.deviceName || "Unknown Device",
            ipAddress: payload.ipAddress || "Unknown IP",
            location: payload.location || "Unknown Location",
            isNewDevice: Boolean(payload.isNewDevice),
            timestamp: new Date(),
          });
        }
      }

      logger.info(`🟢 AUTH.LOGGED_IN event processed for user: ${payload.userId} from ${payload.ipAddress || "Unknown IP"}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.LOGGED_IN event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.LOGGED_OUT, (payload) => {
    // payload expects: { userId, deviceId }
    logger.info(`🔴 AUTH.LOGGED_OUT event processed for user: ${payload?.userId}`);
  });

  /**
   * ==========================================
   * 🔥 Phase 2: OTP & Security Dispatch
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.OTP_GENERATED, async (payload) => {
    try {
      // payload expects: { email, otp, purpose }

      // Queue OTP email dispatch
      if (payload.email && JOBS.OTP_EMAIL) {
        await emailQueue.add(JOBS.OTP_EMAIL, {
          email: payload.email,
          otp: payload.otp,
          purpose: payload.purpose
        });
      }

      logger.info(`🔑 AUTH.OTP_GENERATED event processed for email: ${payload.email}, purpose: ${payload.purpose}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.OTP_GENERATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.PASSWORD_CHANGED, async (payload) => {
    try {
      // payload expects: { userId, email, deviceName, ipAddress, location }

      // Queue security alert email notifying user of credential change
      if (payload.email && JOBS.SECURITY_ALERT_EMAIL) {
        await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
          email: payload.email,
          action: "PASSWORD_CHANGED",
          deviceName: payload.deviceName,
          ipAddress: payload.ipAddress,
          location: payload.location || "Unknown Location",
          timestamp: new Date()
        });
      }

      logger.info(`🔒 AUTH.PASSWORD_CHANGED event processed for user: ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.PASSWORD_CHANGED event: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 3: 30-Day Account Deletion & Restoration Flow
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.ACCOUNT_DELETION_INITIATED, async (payload) => {
    try {
      const { userId, email, name, reason } = payload;
      // Handle either property name safely
      const expiresAt = payload.gracePeriodEndsAt || payload.deletionExpiresAt || payload.deletionScheduledAt;
      const graceDays = payload.gracePeriodDays || 30;

      // 1. Send warning notification email with the grace period restoration details
      if (email && JOBS.ACCOUNT_DELETION_EMAIL) {
        await emailQueue.add(JOBS.ACCOUNT_DELETION_EMAIL, {
          email,
          name: name || "User",
          gracePeriodEndsAt: expiresAt,
          gracePeriodDays: graceDays,
          reason: reason || "User requested",
          timestamp: new Date()
        });
      }

      // 2. Queue push notification alert
      if (JOBS.PUSH_ACCOUNT_DELETION_INITIATED) {
        await notificationQueue.add(JOBS.PUSH_ACCOUNT_DELETION_INITIATED, {
          userId,
          deletionExpiresAt: expiresAt,
          gracePeriodDays: graceDays
        });
      }

      logger.info(`⚠️ AUTH.ACCOUNT_DELETION_INITIATED processed for user: ${userId}. Scheduled purge date: ${expiresAt}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.ACCOUNT_DELETION_INITIATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.ACCOUNT_RESTORED, async (payload) => {
    try {
      // payload expects: { userId, email }

      // Send confirmation email that the scheduled 30-day deletion has been cancelled
      if (payload.email && JOBS.ACCOUNT_RESTORED_EMAIL) {
        await emailQueue.add(JOBS.ACCOUNT_RESTORED_EMAIL, {
          email: payload.email,
          restoredAt: new Date()
        });
      }

      logger.info(`🎉 AUTH.ACCOUNT_RESTORED event processed: User ${payload.userId} successfully restored account and stopped deletion cron.`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.ACCOUNT_RESTORED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.LOCKOUT_TRIGGERED, async (payload) => {
    try {
      // payload expects: { email, userId, lockDurationMinutes }
      if (payload.email && JOBS.SECURITY_ALERT_EMAIL) {
        await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
          email: payload.email,
          action: "ACCOUNT_LOCKED",
          message: "Your account has been temporarily locked due to multiple consecutive failed login attempts.",
          timestamp: new Date()
        });
      }
      logger.warn(`🚨 AUTH.LOCKOUT_TRIGGERED event processed for email: ${payload.email}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.LOCKOUT_TRIGGERED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.AUTH.TOKEN_REUSED, async (payload) => {
    try {
      // payload expects: { userId }
      logger.warn(`🚨 AUTH.TOKEN_REUSED security event processed: Token family revoked for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in AUTH.TOKEN_REUSED event: ${error?.message || String(error)}`);
    }
  });

};

module.exports = registerAuthEvents;