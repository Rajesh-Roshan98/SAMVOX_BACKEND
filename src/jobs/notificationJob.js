const cron = require("node-cron");
const Notification = require("../models/Notification");
const User = require("../models/User");
const logger = require("../config/loggerConfig");

// 🔥 NEW: Import Settings to respect user privacy preferences
const Settings = require("../models/Settings");

// 🔥 NEW: Imported centralized queue constants
const { JOBS } = require("../constants"); // Adjust path if needed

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
        isDeleted: false, // 🔥 FIX: Never send digests to soft-deleted or scheduled-for-deletion accounts
        isOnline: false, // 🔥 FIXED: Using the correct boolean from the User schema instead of the deprecated 'status' string
        lastSeen: { $lt: oneHourAgo },
      }).select("_id email name username"); // 🔥 FIXED: Replaced 'firstName' with 'name username' to match your schema

      if (offlineUsers.length === 0) return;

      // ==========================================
      // 🔥 ENTERPRISE OPTIMIZATION: BATCH FETCHING
      // ==========================================
      const offlineUserIds = offlineUsers.map(user => user._id);

      // 1. Fetch all settings in ONE query
      // 🔥 FIXED: Changed 'user' to 'userId' to perfectly match your Settings.js schema
      const settingsBatch = await Settings.find({ userId: { $in: offlineUserIds } });
      const settingsMap = new Map(settingsBatch.map(s => [s.userId.toString(), s]));

      // 2. Fetch all unread counts in ONE query using Aggregation
      const unreadCountsBatch = await Notification.aggregate([
        { 
          $match: { 
            recipient: { $in: offlineUserIds }, 
            isRead: false, 
            isEmailed: { $ne: true } 
          } 
        },
        { 
          $group: { _id: "$recipient", count: { $sum: 1 } } 
        }
      ]);
      const countsMap = new Map(unreadCountsBatch.map(c => [c._id.toString(), c.count]));

      let emailsQueued = 0;

      for (const user of offlineUsers) {
        const userIdStr = user._id.toString();

        // 🔥 Check if the user actually wants digest emails. 
        // Solved N+1: Using memory map instead of database lookup
        const userSettings = settingsMap.get(userIdStr);
        
        // 🔥 FIXED: Correctly targeted the nested 'notifications.emailNotifications' field
        if (userSettings && userSettings.notifications && userSettings.notifications.emailNotifications === false) {
          continue; 
        }

        // Check if this specific user has unread notifications
        // Solved N+1: Using memory map instead of database lookup
        const unreadCount = countsMap.get(userIdStr) || 0;

        if (unreadCount > 0) {
          // 🔥 UPDATED: Pushes to your Redis BullMQ email queue using centralized JOB constant
          emailQueue.add(JOBS.SEND_EMAIL_DIGEST || "sendDigest", {
            email: user.email,
            name: user.name || user.username, // 🔥 FIXED: Passing the correct name property to the email worker
            count: unreadCount
          });

          // 🔥 Mark these specific notifications as 'emailed' so we don't spam them again tomorrow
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