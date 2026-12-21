const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Queues, Sockets, and Constants
const { EVENT_CONSTANTS, JOBS } = require("../constants");
const { emailQueue } = require("../queues/emailQueue");
const { notificationQueue } = require("../queues/notificationQueue");

const SettingsEmitters = require("../socket/utils/settingsEmitters");
const EmailService = require("../services/emailService");
const CloudinaryService = require("../services/cloudinaryService");
const User = require("../models/User");
const Settings = require("../models/Settings");
const Session = require("../models/Session");
const Chat = require("../models/Chat");
const Group = require("../models/Group");
const Message = require("../models/Message");
const Notification = require("../models/Notification");

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const buildHtmlExportReport = (archive) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>SAMVOX Account Data Export</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #0f172a; padding: 24px; line-height: 1.5; }
    .container { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 28px; }
    h1 { font-size: 22px; margin: 0 0 6px; }
    h2 { font-size: 16px; margin: 24px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #f1f5f9; }
    th { background: #f8fafc; color: #475569; width: 32%; }
    .meta { color: #64748b; font-size: 12px; margin-bottom: 18px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>SAMVOX Personal Data Archive</h1>
    <p class="meta">Exported at ${escapeHtml(archive.exportedAt)} &bull; Account ID: ${escapeHtml(archive.profile.id)}</p>

    <h2>1. Profile &amp; Identity</h2>
    <table>
      <tr><th>Name</th><td>${escapeHtml(archive.profile.name)}</td></tr>
      <tr><th>Username</th><td>@${escapeHtml(archive.profile.username)}</td></tr>
      <tr><th>Email</th><td>${escapeHtml(archive.profile.email)}</td></tr>
      <tr><th>Bio</th><td>${escapeHtml(archive.profile.bio || "—")}</td></tr>
      <tr><th>Joined</th><td>${escapeHtml(archive.profile.createdAt)}</td></tr>
    </table>

    <h2>2. Summary Counts</h2>
    <table>
      <tr><th>Active / Recorded Sessions</th><td>${archive.sessions.length}</td></tr>
      <tr><th>Direct &amp; Group Chats</th><td>${archive.chats.length}</td></tr>
      <tr><th>Group Memberships</th><td>${archive.groups.length}</td></tr>
      <tr><th>Authored Messages</th><td>${archive.messages.length}</td></tr>
      <tr><th>Recent Notifications</th><td>${archive.notifications.length}</td></tr>
    </table>

    <h2>3. Chat &amp; App Settings</h2>
    <pre style="background:#f8fafc;padding:12px;border-radius:8px;font-size:12px;overflow:auto;">${escapeHtml(JSON.stringify(archive.settings, null, 2))}</pre>
  </div>
</body>
</html>`;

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
  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.UPDATED, async (payload) => {
    try {
      // payload expects: { userId, section, data, timestamp }
      
      // Cross-Device Synchronization via Sockets
      SettingsEmitters.emitSettingsSync(payload.userId, payload);

      logger.info(`✅ Settings [${payload.section}] updated for user ${payload.userId} (Sockets synced)`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.UPDATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.RESET, async (payload) => {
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
  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.PRIVACY_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, showOnlineStatus, showLastSeen, timestamp }
      
      // Notify Socket server to broadcast online/offline status change to contacts
      SettingsEmitters.emitPrivacySync(payload.userId, payload);
      logger.info(`🔒 Privacy updated for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.PRIVACY_UPDATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.NOTIFICATION_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, pushEnabled, timestamp }
      logger.info(`🔔 Notification preferences updated for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.NOTIFICATION_UPDATED: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.APPEARANCE_UPDATED, async (payload) => {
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
  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.SECURITY_UPDATED, async (payload) => {
    try {
      // payload expects: { userId, twoFactorEnabled, loginAlerts, timestamp }
      const user = await User.findById(payload.userId).select("email name").lean();
      if (user?.email && JOBS.SECURITY_ALERT_EMAIL) {
        await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
          email: user.email,
          name: user.name || "User",
          action: "SECURITY_SETTINGS_UPDATED",
          message: "Your SAMVOX security preferences were recently updated.",
          timestamp: payload.timestamp || new Date(),
        });
      }
      logger.info(`🛡️ Security settings updated for user ${payload.userId} (Audit logged, Alert queued)`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.SECURITY_UPDATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.TWO_FACTOR_TOGGLED, async (payload) => {
    try {
      // payload expects: { userId, isEnabled, timestamp }
      const user = await User.findById(payload.userId).select("email name").lean();
      if (user?.email && JOBS.SECURITY_ALERT_EMAIL) {
        await emailQueue.add(JOBS.SECURITY_ALERT_EMAIL, {
          email: user.email,
          name: user.name || "User",
          action: payload.isEnabled ? "TWO_FACTOR_ENABLED" : "TWO_FACTOR_DISABLED",
          message: payload.isEnabled
            ? "Two-Factor Authentication (2FA) was enabled on your SAMVOX account."
            : "Two-Factor Authentication (2FA) was disabled on your SAMVOX account.",
          timestamp: payload.timestamp || new Date(),
        });
      }
      logger.info(`🔑 2FA Toggled to [${payload.isEnabled}] for user ${payload.userId}`);
    } catch (error) {
      logger.error(`❌ Error in SETTINGS.TWO_FACTOR_TOGGLED event: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 4: Future BullMQ Background Jobs
   * ==========================================
   */
  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_REQUESTED, async (payload) => {
    const { userId, format = "json", timestamp } = payload || {};
    try {
      const user = await User.findById(userId)
        .select("-password -__v")
        .lean();

      if (!user || !user.email) {
        throw new Error("User record or email not found for data export.");
      }

      const [settings, sessions, chats, groups, messages, notifications] = await Promise.all([
        Settings.findOne({ userId }).select("-_id -userId -__v").lean(),
        Session.find({ userId })
          .select("deviceId deviceName browser os ipAddress location isActive lastActiveAt createdAt -_id")
          .lean(),
        Chat.find({ "participants.userId": userId })
          .select("chatType metadata.chatName lastMessageAt createdAt")
          .lean(),
        Group.find({ "members.user": userId, isDeleted: { $ne: true } })
          .select("name description isPublic createdAt")
          .lean(),
        Message.find({ sender: userId, deletedForEveryone: { $ne: true } })
          .select("targetModel type content mediaUrl poll.question location createdAt")
          .sort({ createdAt: -1 })
          .limit(5000)
          .lean(),
        Notification.find({ recipientId: userId, isDeleted: { $ne: true } })
          .select("type category title body isRead createdAt -_id")
          .sort({ createdAt: -1 })
          .limit(500)
          .lean(),
      ]);

      const archive = {
        exportedAt: timestamp || new Date().toISOString(),
        profile: {
          id: user._id.toString(),
          name: user.name,
          username: user.username,
          email: user.email,
          bio: user.bio || "",
          avatar: user.avatar || null,
          coverImage: user.coverImage || null,
          isEmailVerified: Boolean(user.isEmailVerified),
          createdAt: user.createdAt,
          lastLogin: user.lastLogin || null,
        },
        settings: settings || {},
        sessions,
        chats,
        groups,
        messages,
        notifications,
      };

      const normalizedFormat = format === "html" ? "html" : "json";
      const fileName = `samvox-export-${user.username || user._id}.${normalizedFormat}`;
      const fileContent =
        normalizedFormat === "html"
          ? buildHtmlExportReport(archive)
          : JSON.stringify(archive, null, 2);

      let downloadUrl = null;
      if (CloudinaryService.isConfigured()) {
        try {
          const uploaded = await CloudinaryService.uploadRawBuffer({
            content: fileContent,
            publicId: `export-${user._id.toString()}-${Date.now()}.${normalizedFormat}`,
            folder: "samvox/exports",
          });
          downloadUrl = uploaded.secureUrl;
        } catch (uploadErr) {
          logger.warn(`⚠️ Cloudinary export upload failed, falling back to email attachment: ${uploadErr.message}`);
        }
      }

      await EmailService.sendDataExportEmail({
        email: user.email,
        name: user.name,
        format: normalizedFormat,
        fileName,
        ...(downloadUrl ? { downloadUrl } : { fileContent }),
      });

      eventBus.emit(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_COMPLETED, {
        userId,
        format: normalizedFormat,
        fileName,
        ...(downloadUrl && { downloadUrl }),
        timestamp: new Date().toISOString(),
      });

      logger.info(`📦 GDPR data export (${normalizedFormat}) generated and delivered to ${user.email}`);
    } catch (error) {
      logger.error(`❌ Error processing data export for user ${userId}: ${error?.message || String(error)}`);
      eventBus.emit(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_FAILED, {
        userId,
        reason: error?.message || "Export generation failed",
        timestamp: new Date().toISOString(),
      });
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_COMPLETED, async (payload) => {
    try {
      // Email (with downloadUrl or attachment fallback) is already dispatched in DATA_EXPORT_REQUESTED
      logger.info(`✅ Data export completed for user ${payload.userId} (${payload.fileName}).`);
    } catch (error) {
      logger.error(`❌ Error in DATA_EXPORT_COMPLETED: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.SETTINGS.DATA_EXPORT_FAILED, async (payload) => {
    try {
      // payload expects: { userId, reason, timestamp }
      logger.error(`❌ Data export failed for user ${payload.userId}: ${payload.reason}`);
    } catch (error) {
      logger.error(`❌ Error logging data export failure: ${error?.message || String(error)}`);
    }
  });

};

module.exports = registerSettingsEvents;