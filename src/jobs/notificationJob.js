const cron = require("node-cron");
const Notification = require("../models/Notification");
const User = require("../models/User");
const logger = require("../config/loggerConfig");

// 🔥 NEW: Import Settings to respect user privacy preferences
const Settings = require("../models/Settings");

// 🔥 UNCOMMENTED: The BullMQ queue is now officially active
const { emailQueue } = require("../queues/emailQueue"); 

const startNotificationJob = () => {
  // Runs every 12 hours (e.g., 12:00 PM and 12:00 AM)
  cron.schedule("0 */12 * * *", async () => {
    try {
      logger.info("📬 [CRON] Running unread notification digest job...");

      // Find users who have been offline for more than 1 hour
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const offlineUsers = await User.find({
        status: "offline",
        lastSeen: { $lt: oneHourAgo },
      }).select("_id email firstName");

      let emailsQueued = 0;

      for (const user of offlineUsers) {
        // 🔥 NEW: Check if the user actually wants digest emails. 
        // If they opted out, skip to the next user immediately.
        const userSettings = await Settings.findOne({ user: user._id });
        if (userSettings && userSettings.emailNotifications === false) {
          continue; 
        }

        // Check if this specific user has unread notifications
        const unreadCount = await Notification.countDocuments({
          recipient: user._id,
          isRead: false,
          isEmailed: { $ne: true } // 🔥 NEW: Exclude alerts we've already emailed them about
        });

        if (unreadCount > 0) {
          // 🔥 UNCOMMENTED: Push to your Redis BullMQ email queue
          emailQueue.add("sendDigest", {
            email: user.email,
            name: user.firstName,
            count: unreadCount
          });

          // 🔥 NEW: Mark these specific notifications as 'emailed' so we don't spam them again tomorrow
          await Notification.updateMany(
            { recipient: user._id, isRead: false, isEmailed: { $ne: true } },
            { $set: { isEmailed: true } }
          );

          emailsQueued++;
        }
      }

      logger.info(
        `✅ [CRON] Digest job completed. Queued ${emailsQueued} summary emails.`,
      );
    } catch (error) {
      logger.error(
        `❌ [CRON] Notification digest job failed: ${error.message}`,
      );
    }
  });
};

module.exports = startNotificationJob;