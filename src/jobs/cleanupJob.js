const cron = require("node-cron");
const fs = require("fs"); // 🔥 NEW: For local file system operations
const path = require("path"); // 🔥 NEW: For resolving directory paths

const User = require("../models/User");
const Message = require("../models/Message");
const Group = require("../models/Group");
const Chat = require("../models/Chat");
const dateHelpers = require("../utils/dateHelpers");

// 🔥 NEW: Added Models for comprehensive system garbage collection
const Session = require("../models/Session");
const Notification = require("../models/Notification");
const Settings = require("../models/Settings");
const Otp = require("../models/Otp");

const logger = require("../config/loggerConfig");
const eventBus = require("../events/eventBus");
const { JOBS, EVENT_CONSTANTS } = require("../constants");
const { mediaQueue } = require("../queues/mediaQueue");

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
      // First, get the IDs and AVATARS so we can clean Cloudinary and Settings
      const unverifiedUsers = await User.find({
        isEmailVerified: false,
        createdAt: { $lt: oneDayAgo },
      }).select("_id avatar coverImage"); // 🔥 FIX: Selected media fields

      if (unverifiedUsers.length > 0) {
        const unverifiedIds = unverifiedUsers.map(u => u._id);
        
        // 🔥 FIX: Queue media for deletion before wiping the database record
        for (const user of unverifiedUsers) {
          if (user.avatar) await mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: user.avatar });
          if (user.coverImage) await mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: user.coverImage });
        }
        
        await Promise.all([
          User.deleteMany({ _id: { $in: unverifiedIds } }),
          Settings.deleteMany({ userId: { $in: unverifiedIds } }),
          Session.deleteMany({ userId: { $in: unverifiedIds } }),
          Otp.deleteMany({ userId: { $in: unverifiedIds } }),
          Notification.deleteMany({ recipientId: { $in: unverifiedIds } })
        ]);
        
        logger.info(`✅ [CRON] Cleanup complete: Purged ${unverifiedIds.length} unverified zombie accounts and their associated settings, sessions, and OTPs.`);
      } else {
        logger.info("✅ [CRON] Cleanup complete: No zombie accounts found.");
      }

      // MongoDB handles OTP, Session, and Disappearing Message deletion natively via TTL indexes.

      // ==========================================
      // 🔥 Account Deletion Execution (User Module)
      // ==========================================
      // Find all accounts marked for deletion where the 30-day grace period has officially expired
      const expiredAccounts = await User.find({ 
        isDeleted: true, 
        deletionScheduledAt: { $exists: true, $ne: null, $lte: new Date() } 
      }).select("_id avatar coverImage email");

      if (expiredAccounts.length > 0) {
        const expiredIds = expiredAccounts.map(user => user._id);

        // 1. Emit permanent deletion event to trigger Cloudinary media cleanup in userEvents.js
        for (const user of expiredAccounts) {
          eventBus.emit(EVENT_CONSTANTS.USER.PERMANENTLY_DELETED, {
            userId: user._id.toString(),
            avatarPublicId: user.avatar || null,
            coverImagePublicId: user.coverImage || null
          });
        }

        const expiredEmails = expiredAccounts.map(u => u.email).filter(Boolean);

        // 2. Cascade hard delete user records and associated documents
        await Promise.all([
          User.deleteMany({ _id: { $in: expiredIds } }),
          Settings.deleteMany({ userId: { $in: expiredIds } }),
          Session.deleteMany({ userId: { $in: expiredIds } }),
          Notification.deleteMany({ recipientId: { $in: expiredIds } }),
          Otp.deleteMany({ $or: [{ userId: { $in: expiredIds } }, { email: { $in: expiredEmails } }] })
        ]);
        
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
      const now = new Date();

      const notificationResult = await Notification.deleteMany({
        $or: [
          { isDeleted: true, deletedAt: { $lte: thirtyDaysAgo } },
          { isRead: true, createdAt: { $lt: thirtyDaysAgo } },
          { expiresAt: { $exists: true, $ne: null, $lte: now } }
        ]
      });
      if (notificationResult.deletedCount > 0) {
        logger.info(`✅ [CRON] Purged ${notificationResult.deletedCount} expired, soft-deleted, and stale read notifications.`);
      }

      // ==========================================
      // 🔥 NEW: Phase 1 Soft-Delete Cleanup
      // ==========================================
      // Hard-delete messages that were marked deleted more than 30 days ago
      const softDeletedResult = await Message.deleteMany({
        $or: [{ deletedForEveryone: true }, { isDeleted: true }],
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
      }).select('_id avatarPublicId'); // 🔥 FIX: Grab avatarPublicId to clean Cloudinary

      if (groupsToDelete.length > 0) {
        const groupIds = groupsToDelete.map(g => g._id);
        
        // 🔥 FIX: Queue Cloudinary group avatar cleanup
        for (const group of groupsToDelete) {
          if (group.avatarPublicId) {
            await mediaQueue.add(JOBS.DELETE_GROUP_AVATAR, { publicId: group.avatarPublicId });
          }
        }

        // 🔥 FIX: Find corresponding Group Chat containers
        const groupChats = await Chat.find({ groupId: { $in: groupIds } }).select('_id');
        const groupChatIds = groupChats.map(c => c._id);

        // 1. Find all messages with media attachments in these group chats
        const groupMessagesWithMedia = await Message.find({
          targetId: { $in: [...groupIds, ...groupChatIds] },
          mediaUrl: { $exists: true, $ne: null }
        }).select("mediaDetails.publicId");

        // 2. Queue each file for deletion from Cloudinary
        for (const msg of groupMessagesWithMedia) {
          if (msg.mediaDetails?.publicId) {
            await mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: msg.mediaDetails.publicId });
          }
        }

        // 3. Clear all messages belonging to these group chat containers
        const clearedGroupMsgs = await Message.deleteMany({ 
          targetId: { $in: [...groupIds, ...groupChatIds] },
          targetModel: { $in: ["Group", "Chat"] }
        });
        if (clearedGroupMsgs.deletedCount > 0) {
          logger.info(`✅ [CRON] Cascade cleared ${clearedGroupMsgs.deletedCount} messages from deleted groups.`);
        }

        // Hard-delete associated Chat containers and Group documents
        await Chat.deleteMany({ groupId: { $in: groupIds } });
        const deletedGroupsResult = await Group.deleteMany({ _id: { $in: groupIds } });
        logger.info(`✅ [CRON] Purged ${deletedGroupsResult.deletedCount} permanently deleted groups and their chat containers (older than 30 days).`);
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
        
        // 1. Find all messages with media attachments in these direct chats
        const chatMessagesWithMedia = await Message.find({
          targetId: { $in: chatIds },
          mediaUrl: { $exists: true, $ne: null }
        }).select("mediaDetails.publicId");

        // 2. Queue each file for deletion from Cloudinary
        for (const msg of chatMessagesWithMedia) {
          if (msg.mediaDetails?.publicId) {
            await mediaQueue.add(JOBS.DELETE_AVATAR, { publicId: msg.mediaDetails.publicId });
          }
        }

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