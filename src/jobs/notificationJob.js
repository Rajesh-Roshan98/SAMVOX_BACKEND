const cron = require("node-cron");
const Notification = require("../models/Notification");
const User = require("../models/User");
const logger = require("../config/loggerConfig");
// const { emailQueue } = require("../queues/emailQueue"); // Uncomment when queues are built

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
        // Check if this specific user has unread notifications
        const unreadCount = await Notification.countDocuments({
          recipient: user._id,
          isRead: false,
        });

        if (unreadCount > 0) {
          // Push to your Redis BullMQ email queue
          // emailQueue.add("sendDigest", {
          //   email: user.email,
          //   name: user.firstName,
          //   count: unreadCount
          // });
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
