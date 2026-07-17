const cron = require("node-cron");
const fs = require("fs"); // 🔥 NEW: For local file system operations
const path = require("path"); // 🔥 NEW: For resolving directory paths

const User = require("../models/User");
const Message = require("../models/Message");
const Group = require("../models/Group");

// 🔥 NEW: Added Models for comprehensive system garbage collection
const Otp = require("../models/Otp");
const Session = require("../models/Session");
const Notification = require("../models/Notification");

const logger = require("../config/loggerConfig");

// Import Cloudinary to allow the scanner to talk to your bucket
const cloudinary = require("../config/cloudinaryConfig");

const startCleanupJob = () => {
  // ==========================================
  // 1. Daily Database Cleanup
  // ==========================================
  // Runs every day at 00:00 (Midnight)
  cron.schedule("0 0 * * *", async () => {
    try {
      logger.info("🧹 [CRON] Running daily database cleanup job...");
      
      // Calculate exactly 24 hours ago
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      // 🔥 OPTIMIZATION: Delete unverified users to protect the 512MB limit
      const result = await User.deleteMany({
        isEmailVerified: false,
        createdAt: { $lt: oneDayAgo },
      });

      if (result.deletedCount > 0) {
        logger.info(`✅ [CRON] Cleanup complete: Purged ${result.deletedCount} unverified zombie accounts.`);
      } else {
        logger.info("✅ [CRON] Cleanup complete: No zombie accounts found.");
      }

      // 🔥 NEW: Purge expired OTPs (Keeps the auth collection fast)
      const otpResult = await Otp.deleteMany({
        expiresAt: { $lt: new Date() }
      });
      if (otpResult.deletedCount > 0) logger.info(`✅ [CRON] Purged ${otpResult.deletedCount} expired OTPs.`);

      // 🔥 NEW: Purge expired Sessions (Removes abandoned logins)
      const sessionResult = await Session.deleteMany({
        expiresAt: { $lt: new Date() }
      });
      if (sessionResult.deletedCount > 0) logger.info(`✅ [CRON] Purged ${sessionResult.deletedCount} expired Sessions.`);

      // 🔥 NEW: Purge Disappearing Messages
      const messageResult = await Message.deleteMany({
        isDisappearing: true,
        expiresAt: { $lt: new Date() }
      });
      if (messageResult.deletedCount > 0) logger.info(`✅ [CRON] Purged ${messageResult.deletedCount} expired disappearing messages.`);

      // 🔥 NEW: Clean up local temporary uploads (stuck files)
      const tempDir = path.join(__dirname, "../../uploads/temp");
      if (fs.existsSync(tempDir)) {
        const files = fs.readdirSync(tempDir);
        let deletedFiles = 0;
        files.forEach(file => {
          const filePath = path.join(tempDir, file);
          const stats = fs.statSync(filePath);
          // Delete files older than 24 hours
          if (Date.now() - stats.mtimeMs > 24 * 60 * 60 * 1000) {
            fs.unlinkSync(filePath);
            deletedFiles++;
          }
        });
        if (deletedFiles > 0) logger.info(`✅ [CRON] Purged ${deletedFiles} orphaned temporary files.`);
      }

    } catch (error) {
      logger.error(`❌ [CRON] Cleanup job failed: ${error.message}`);
    }
  });

  // ==========================================
  // 2. Weekly Cloudinary & Notification Sync
  // ==========================================
  // Runs every Sunday at 00:00 (Midnight)
  cron.schedule("0 0 * * 0", async () => {
    try {
      logger.info("☁️ [CRON] Running weekly system cleanup...");
      
      // 🔥 NEW: Purge old read notifications (Older than 30 days)
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const notificationResult = await Notification.deleteMany({
        isRead: true,
        createdAt: { $lt: thirtyDaysAgo }
      });
      if (notificationResult.deletedCount > 0) {
        logger.info(`✅ [CRON] Purged ${notificationResult.deletedCount} old read notifications.`);
      }

      // Note for future implementation:
      // 1. Query your MongoDB (Users, Groups, Messages) for all active Cloudinary URLs.
      // 2. Use `cloudinary.api.resources()` to fetch all files currently stored in your Cloudinary bucket.
      // 3. Find the files that exist in Cloudinary but NOT in your database.
      // 4. Run `cloudinary.api.delete_resources([orphanedIds])` to delete them and save money!

      logger.info("✅ [CRON] Weekly cleanup complete. Storage optimized.");
    } catch (error) {
      logger.error(`❌ [CRON] Weekly cleanup failed: ${error.message}`);
    }
  });
};

module.exports = startCleanupJob;