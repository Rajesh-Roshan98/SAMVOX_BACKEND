const cron = require("node-cron");
const fs = require("fs"); // 🔥 NEW: For local file system operations
const path = require("path"); // 🔥 NEW: For resolving directory paths

const User = require("../models/User");
const Message = require("../models/Message");
const Group = require("../models/Group");
const Chat = require("../models/Chat"); // 🔥 NEW: Added Chat model for Direct Chat cleanup
const dateHelpers = require("../utils/dateHelpers");

// 🔥 NEW: Added Models for comprehensive system garbage collection
const Otp = require("../models/Otp");
const Session = require("../models/Session");
const Notification = require("../models/Notification");
const Settings = require("../models/Settings"); // 🔥 NEW: Added Settings model

const logger = require("../config/loggerConfig");
const { APP_CONSTANTS, JOBS } = require("../constants"); // 🔥 NEW: For grace period lookup
const { mediaQueue } = require("../queues/mediaQueue"); // 🔥 NEW: To purge media on deletion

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
      const oneDayAgo = dateHelpers.subtractHours(24);

      // 🔥 OPTIMIZATION: Delete unverified users to protect the 512MB limit
      // First, get the IDs so we can delete their settings too
      const unverifiedUsers = await User.find({
        isEmailVerified: false,
        createdAt: { $lt: oneDayAgo },
      }).select("_id");

      if (unverifiedUsers.length > 0) {
        const unverifiedIds = unverifiedUsers.map(u => u._id);
        
        await User.deleteMany({ _id: { $in: unverifiedIds } });
        
        // 🔥 NEW: Clean up orphaned settings for unverified accounts
        const settingsResult = await Settings.deleteMany({ userId: { $in: unverifiedIds } });
        
        logger.info(`✅ [CRON] Cleanup complete: Purged ${unverifiedIds.length} unverified zombie accounts and ${settingsResult.deletedCount} orphaned settings.`);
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
      // 🔥 NEW: Account Deletion Execution (User Module)
      // ==========================================
      // Find all accounts marked for deletion where the 30-day grace period has officially expired
      const expiredAccounts = await User.find({ 
        isDeleted: true, 
        deletionScheduledAt: { $lte: new Date() } 
      }).select("_id avatar coverImage");

      if (expiredAccounts.length > 0) {
        const expiredIds = expiredAccounts.map(user => user._id);

        // 1. Queue media for permanent deletion from Cloudinary
        for (const user of expiredAccounts) {
          if (user.avatar) await mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: user.avatar });
          if (user.coverImage) await mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: user.coverImage });
        }

        // 2. Cascade Hard Delete the user records and their associated metadata
        await User.deleteMany({ _id: { $in: expiredIds } });
        await Settings.deleteMany({ userId: { $in: expiredIds } });
        await Session.deleteMany({ userId: { $in: expiredIds } });
        
        logger.info(`✅ [CRON] Purged ${expiredIds.length} accounts that exceeded their 30-day deletion grace period.`);
      }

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
          if (stats.mtime < oneDayAgo) {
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
      const thirtyDaysAgo = dateHelpers.subtractDays(30);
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
        
        // Step A: Hard-delete the group containers FIRST
        const deletedGroupsResult = await Group.deleteMany({ _id: { $in: groupIds } });
        logger.info(`✅ [CRON] Purged ${deletedGroupsResult.deletedCount} permanently deleted groups (older than 30 days).`);
      }

      // ==========================================
      // 🔥 UPGRADED: Cascade Clear & Delete Unified Chats (Direct & Group Containers)
      // ==========================================
      const chatsToDelete = await Chat.find({ 
        isDeleted: true, 
        updatedAt: { $lt: thirtyDaysAgo } 
      }).select('_id');

      if (chatsToDelete.length > 0) {
        const chatIds = chatsToDelete.map(c => c._id);
        
        // Step A: Clear all messages belonging to these chat containers using targetId/targetModel
        const clearedChatMsgs = await Message.deleteMany({ 
          targetId: { $in: chatIds },
          targetModel: "Chat"
        });
        if (clearedChatMsgs.deletedCount > 0) logger.info(`✅ [CRON] Cascade cleared ${clearedChatMsgs.deletedCount} messages from deleted chats.`);

        // Step B: Hard-delete the direct chat containers
        const deletedChatsResult = await Chat.deleteMany({ _id: { $in: chatIds } });
        logger.info(`✅ [CRON] Purged ${deletedChatsResult.deletedCount} permanently deleted direct chats (older than 30 days).`);
      }

      // ==========================================
      // 🔥 NEW: Cleanup Expired Data Exports
      // ==========================================
      // Note: Full implementation requires storing export metadata in a DB collection.
      // This is a placeholder for when you implement the data export generation.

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