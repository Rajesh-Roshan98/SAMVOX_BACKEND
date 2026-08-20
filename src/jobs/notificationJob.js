const cron = require("node-cron");
const Notification = require("../models/Notification");
const User = require("../models/User");
const logger = require("../config/loggerConfig");

// 🔥 NEW: Import Settings and Feature Flags
const Settings = require("../models/Settings");
const features = require("../config/features");

// 🔥 NEW: Imported centralized queue constants
const { JOBS } = require("../constants");

// 🔥 UNCOMMENTED: The BullMQ queue is now officially active
const { emailQueue } = require("../queues/emailQueue"); 

const startNotificationJob = () => {
  // Runs every 12 hours (e.g., 12:00 PM and 12:00 AM)
  cron.schedule("0 */12 * * *", async () => {
    try {
      // 🛑 Skip job if email dispatch is disabled or maintenance is active
      if (!features.enableEmails || features.globalMaintenance || features.modules.notifications) {
        logger.info("⏸️ [CRON] Notification digest skipped (emails disabled or maintenance active).");
        return;
      }

      logger.info("📬 [CRON] Running unread notification digest job...");

      // Find users who have been offline for more than 1 hour (or newly created offline users with no lastSeen yet)
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
      const offlineUsers = await User.find({
        isDeleted: false,
        isOnline: false,
        $or: [
          { lastSeen: { $lt: oneHourAgo } },
          { lastSeen: null, createdAt: { $lt: oneHourAgo } },
          { lastSeen: { $exists: false }, createdAt: { $lt: oneHourAgo } }
        ]
      }).select("_id email name username").lean();

      if (offlineUsers.length === 0) return;

      // ==========================================
      // 🔥 ENTERPRISE OPTIMIZATION: BATCH FETCHING
      // ==========================================
      const offlineUserIds = offlineUsers.map(user => user._id);

      // 1. Fetch only email notification preference in ONE lean query
      const settingsBatch = await Settings.find({ userId: { $in: offlineUserIds } })
        .select("userId notifications.emailNotifications")
        .lean();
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
      const emailedUserIds = []; // 🔥 FIX: Array to hold IDs for bulk DB update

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
          // Push to BullMQ email queue with userId and job fallback
          await emailQueue.add(JOBS.SEND_EMAIL_DIGEST, {
            userId: user._id.toString(),
            email: user.email,
            name: user.name || user.username,
            count: unreadCount
          });

          // 🔥 FIX: Store the ID in RAM instead of hitting the DB right now
          emailedUserIds.push(user._id);

          emailsQueued++;
        }
      }

      // 🔥 FIX: Execute a SINGLE massive bulk update AFTER the loop. (O(1) instead of O(N) operations)
      if (emailedUserIds.length > 0) {
        await Notification.updateMany(
          { recipient: { $in: emailedUserIds }, isRead: false, isEmailed: { $ne: true } },
          { $set: { isEmailed: true } }
        );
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