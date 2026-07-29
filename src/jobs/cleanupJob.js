const cron = require("node-cron");
const fs = require("fs"); // 🔥 NEW: For local file system operations
const path = require("path"); // 🔥 NEW: For resolving directory paths

const User = require("../models/User");
const Message = require("../models/Message");
const Group = require("../models/Group");
const Chat = require("../models/Chat"); // 🔥 NEW: Added Chat model for Direct Chat cleanup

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

      // 🔥 NEW: Purge Disappearing Messages (Phase 3)
      const messageResult = await Message.deleteMany({
        isDisappearing: true,
        expiresAt: { $lt: new Date() }
      });
      if (messageResult.deletedCount > 0) logger.info(`✅ [CRON] Purged ${messageResult.deletedCount} expired disappearing messages.`);

      // ==========================================
      // 🔥 OPTIMIZATION: Non-Blocking File Cleanup 
      // ==========================================
      // Uses fs.promises to prevent I/O blocking when handling thousands of files
      const tempDir = path.join(__dirname, "../../uploads/temp");
      if (fs.existsSync(tempDir)) {
        // Asynchronously read the directory
        const files = await fs.promises.readdir(tempDir);
        let deletedFiles = 0;
        
        // Swapped to for...of loop to correctly await the async file operations
        for (const file of files) {
          const filePath = path.join(tempDir, file);
          
          // Asynchronously check file stats
          const stats = await fs.promises.stat(filePath);
          
          // Delete files older than 24 hours
          if (Date.now() - stats.mtimeMs > 24 * 60 * 60 * 1000) {
            // Asynchronously delete the file
            await fs.promises.unlink(filePath);
            deletedFiles++;
          }
        }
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

      // ==========================================
      // 🔥 NEW: Phase 1 Soft-Delete Cleanup
      // ==========================================
      // Hard-delete messages that were "Deleted for Everyone" more than 30 days ago
      const softDeletedResult = await Message.deleteMany({
        deletedForEveryone: true,
        updatedAt: { $lt: thirtyDaysAgo }
      });
      if (softDeletedResult.deletedCount > 0) {
        logger.info(`✅ [CRON] Purged ${softDeletedResult.deletedCount} permanently deleted messages (older than 30 days).`);
      }

      // ==========================================
      // 🔥 UPGRADED: Cascade Clear & Delete Groups
      // ==========================================
      const groupsToDelete = await Group.find({ 
        isDeleted: true, 
        updatedAt: { $lt: thirtyDaysAgo } 
      }).select('_id');

      if (groupsToDelete.length > 0) {
        const groupIds = groupsToDelete.map(g => g._id);
        
        // Step A: Clear all messages belonging to these groups
        const clearedGroupMsgs = await Message.deleteMany({ groupId: { $in: groupIds } });
        if (clearedGroupMsgs.deletedCount > 0) logger.info(`✅ [CRON] Cascade cleared ${clearedGroupMsgs.deletedCount} messages from deleted groups.`);

        // Step B: Hard-delete the group containers
        const deletedGroupsResult = await Group.deleteMany({ _id: { $in: groupIds } });
        logger.info(`✅ [CRON] Purged ${deletedGroupsResult.deletedCount} permanently deleted groups (older than 30 days).`);
      }

      // ==========================================
      // 🔥 UPGRADED: Cascade Clear & Delete Direct Chats
      // ==========================================
      const chatsToDelete = await Chat.find({ 
        isDeleted: true, 
        updatedAt: { $lt: thirtyDaysAgo } 
      }).select('_id');

      if (chatsToDelete.length > 0) {
        const chatIds = chatsToDelete.map(c => c._id);
        
        // Step A: Clear all messages belonging to these direct chats
        const clearedChatMsgs = await Message.deleteMany({ chatId: { $in: chatIds } });
        if (clearedChatMsgs.deletedCount > 0) logger.info(`✅ [CRON] Cascade cleared ${clearedChatMsgs.deletedCount} messages from deleted direct chats.`);

        // Step B: Hard-delete the direct chat containers
        const deletedChatsResult = await Chat.deleteMany({ _id: { $in: chatIds } });
        logger.info(`✅ [CRON] Purged ${deletedChatsResult.deletedCount} permanently deleted direct chats (older than 30 days).`);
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