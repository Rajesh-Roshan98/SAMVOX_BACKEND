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
const CloudinaryService = require("../services/cloudinaryService");
const { JOBS, EVENT_CONSTANTS, APP_CONSTANTS } = require("../constants");
const { mediaQueue } = require("../queues/mediaQueue");
const MessageRepository = require("../repositories/messageRepository");
const { extractBulkMessagesMedia } = require("../utils/mediaExtractor");

/**
 * Sweeps and deletes expired disappearing messages in bounded batches after extracting and queueing all media.
 * Continues processing until no more full batches remain or MAX_ITERATIONS is reached to prevent backlog buildup.
 *
 * @param {number} [batchSize=500] - Maximum records per database query batch
 * @param {number} [maxIterations=20] - Safety ceiling to prevent runaway cron execution (up to 10,000 messages)
 * @returns {Promise<{processedCount: number, mediaCount: number, backlogRemains: boolean}>}
 */
const processDisappearingMessages = async (
  batchSize = APP_CONSTANTS.CLEANUP.BATCH_SIZE,
  maxIterations = APP_CONSTANTS.CLEANUP.MAX_ITERATIONS
) => {
  try {
    logger.info("⏳ [CRON] Scanning for expired disappearing messages...");

    let totalProcessed = 0;
    let totalMedia = 0;
    let iteration = 0;
    let backlogRemains = false;

    while (iteration < maxIterations) {
      iteration++;
      const expiredMessages = await MessageRepository.findExpiredDisappearingMessages(batchSize);

      if (!expiredMessages || expiredMessages.length === 0) {
        if (totalProcessed === 0) {
          logger.info("✅ [CRON] No expired disappearing messages found.");
        }
        break;
      }

      logger.info(
        `🧹 [CRON] Batch ${iteration}: Found ${expiredMessages.length} expired disappearing messages.`
      );

      // 1. Collect valid media metadata across all expired messages in this batch
      const mediaFiles = extractBulkMessagesMedia(expiredMessages);

      // 2. Queue media deletion in reasonable chunks (up to 100 per bulk job)
      if (mediaFiles.length > 0) {
        const CHUNK_SIZE = APP_CONSTANTS.CLEANUP.MEDIA_CHUNK_SIZE;
        for (let i = 0; i < mediaFiles.length; i += CHUNK_SIZE) {
          const chunk = mediaFiles.slice(i, i + CHUNK_SIZE);
          await mediaQueue.add(JOBS.DELETE_BULK_MEDIA, { files: chunk })?.catch((err) => {
            logger.error(`❌ Failed to enqueue bulk media deletion in disappearing batch ${iteration}: ${err.message}`);
          });
        }
        logger.info(
          `🗑️ [CRON] Batch ${iteration}: Queued ${mediaFiles.length} media assets for deletion from disappearing messages.`
        );
      }

      // 3. Hard-delete expired message records after media metadata has been collected and queued
      const messageIds = expiredMessages.map((m) => m._id);
      const deleteResult = await MessageRepository.deleteMessagesByIds(messageIds);

      const deletedCount = deleteResult?.deletedCount || 0;
      totalProcessed += deletedCount;
      totalMedia += mediaFiles.length;

      logger.info(
        `✅ [CRON] Batch ${iteration}: Hard-deleted ${deletedCount} expired disappearing messages.`
      );

      // If this batch returned fewer records than batchSize, all expired messages are drained
      if (expiredMessages.length < batchSize) {
        break;
      }

      // If we reached maxIterations and the last batch was full, a backlog remains
      if (iteration === maxIterations) {
        backlogRemains = true;
      }
    }

    if (backlogRemains) {
      logger.warn(
        `⚠️ [CRON] Disappearing message cleanup reached MAX_ITERATIONS limit (${maxIterations} batches / ${totalProcessed} messages). Backlog remains and will continue on next scheduled run.`
      );
    } else if (totalProcessed > 0) {
      logger.info(
        `🎉 [CRON] Disappearing message cleanup completed: ${totalProcessed} messages purged, ${totalMedia} media assets queued.`
      );
    }

    return { processedCount: totalProcessed, mediaCount: totalMedia, backlogRemains };
  } catch (error) {
    logger.error(`❌ [CRON] Disappearing message cleanup failed: ${error.message}`);
    throw error;
  }
};

/**
 * Hard-deletes soft-deleted messages older than 30 days after extracting and queueing all media.
 */
const processSoftDeletedMessages = async (
  thirtyDaysAgo = dateHelpers.subtractDays(APP_CONSTANTS.CLEANUP.RETENTION_DAYS)
) => {
  try {
    const eligibleSoftDeleted = await MessageRepository.findEligibleSoftDeletedMessages(
      thirtyDaysAgo,
      APP_CONSTANTS.CLEANUP.BATCH_SIZE
    );

    if (eligibleSoftDeleted.length === 0) {
      return { processedCount: 0, mediaCount: 0 };
    }

    const mediaFiles = extractBulkMessagesMedia(eligibleSoftDeleted);

    if (mediaFiles.length > 0) {
      const CHUNK_SIZE = APP_CONSTANTS.CLEANUP.MEDIA_CHUNK_SIZE;
      for (let i = 0; i < mediaFiles.length; i += CHUNK_SIZE) {
        const chunk = mediaFiles.slice(i, i + CHUNK_SIZE);
        await mediaQueue.add(JOBS.DELETE_BULK_MEDIA, { files: chunk });
      }
      logger.info(`🗑️ [CRON] Queued ${mediaFiles.length} media assets from soft-deleted messages.`);
    }

    const idsToDelete = eligibleSoftDeleted.map((m) => m._id);
    const softDeletedResult = await MessageRepository.deleteMessagesByIds(idsToDelete);
    logger.info(`✅ [CRON] Purged ${softDeletedResult.deletedCount} permanently deleted messages (older than 30 days).`);

    return { processedCount: softDeletedResult.deletedCount, mediaCount: mediaFiles.length };
  } catch (error) {
    logger.error(`❌ [CRON] Soft-deleted message cleanup failed: ${error.message}`);
    throw error;
  }
};

/**
 * Safely resolves a Cloudinary public ID from either an explicit publicId field or legacy URL/string.
 * Returns null if no valid Cloudinary identifier can be determined.
 */
const resolveMediaPublicId = (storedPublicId, legacyUrlOrId) => {
  if (storedPublicId && typeof storedPublicId === "string" && storedPublicId.trim() !== "") {
    return storedPublicId.trim();
  }

  if (!legacyUrlOrId || typeof legacyUrlOrId !== "string" || legacyUrlOrId.trim() === "") {
    return null;
  }

  const trimmed = legacyUrlOrId.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const uploadIndex = trimmed.indexOf("/upload/");
      if (uploadIndex !== -1) {
        let pathAfterUpload = trimmed.substring(uploadIndex + 8);
        pathAfterUpload = pathAfterUpload.replace(/^(?:[^\/]+\/)*?(?:v\d+\/)/, "");
        const lastDot = pathAfterUpload.lastIndexOf(".");
        return lastDot !== -1 ? pathAfterUpload.substring(0, lastDot) : pathAfterUpload;
      }
      const urlParts = trimmed.split("/");
      const filenameWithExtension = urlParts[urlParts.length - 1];
      if (!filenameWithExtension) return null;
      const publicId = filenameWithExtension.includes(".")
        ? filenameWithExtension.substring(0, filenameWithExtension.lastIndexOf("."))
        : filenameWithExtension;
      const folder = urlParts[urlParts.length - 2] || "";
      return folder ? `${folder}/${publicId}` : publicId;
    } catch {
      return null;
    }
  }

  return trimmed;
};

/**
 * Bounded batch-drained cleanup of unverified zombie accounts older than cutoffDate.
 * Avoids loading unbounded documents into Node.js heap and avoids monolithic DB locks.
 */
const processUnverifiedZombieAccounts = async (
  batchSize = APP_CONSTANTS.CLEANUP.BATCH_SIZE,
  maxIterations = APP_CONSTANTS.CLEANUP.MAX_ITERATIONS,
  cutoffDate = dateHelpers.subtractHours(APP_CONSTANTS.CLEANUP.ZOMBIE_CUTOFF_HOURS)
) => {
  let totalPurged = 0;
  let iteration = 0;
  let backlogRemains = false;

  try {
    while (iteration < maxIterations) {
      iteration++;

      const unverifiedUsers = await User.find({
        isEmailVerified: false,
        createdAt: { $lt: cutoffDate },
      })
        .select("_id avatar coverImage avatarPublicId coverImagePublicId")
        .limit(batchSize)
        .lean();

      if (!unverifiedUsers || unverifiedUsers.length === 0) {
        if (totalPurged === 0) {
          logger.info("✅ [CRON] Cleanup complete: No zombie accounts found.");
        }
        break;
      }

      const unverifiedIds = unverifiedUsers.map((u) => u._id);

      // Queue media deletion for this batch using canonical JOBS.DELETE_MEDIA
      for (const user of unverifiedUsers) {
        const avatarId = resolveMediaPublicId(user.avatarPublicId, user.avatar);
        if (avatarId) {
          await mediaQueue.add(JOBS.DELETE_MEDIA, { publicId: avatarId, resourceType: APP_CONSTANTS.RESOURCE_TYPES.IMAGE })?.catch((err) => {
            logger.error(`❌ Failed to enqueue zombie avatar deletion for user ${user._id}: ${err.message}`);
          });
        }
        const coverId = resolveMediaPublicId(user.coverImagePublicId, user.coverImage);
        if (coverId) {
          await mediaQueue.add(JOBS.DELETE_MEDIA, { publicId: coverId, resourceType: APP_CONSTANTS.RESOURCE_TYPES.IMAGE })?.catch((err) => {
            logger.error(`❌ Failed to enqueue zombie cover image deletion for user ${user._id}: ${err.message}`);
          });
        }
      }

      await Promise.all([
        User.deleteMany({ _id: { $in: unverifiedIds } }),
        Settings.deleteMany({ userId: { $in: unverifiedIds } }),
        Session.deleteMany({ userId: { $in: unverifiedIds } }),
        Otp.deleteMany({ userId: { $in: unverifiedIds } }),
        Notification.deleteMany({ recipientId: { $in: unverifiedIds } }),
      ]);

      totalPurged += unverifiedIds.length;
      logger.info(`🧹 [CRON] Batch ${iteration}: Purged ${unverifiedIds.length} unverified zombie accounts.`);

      if (unverifiedUsers.length < batchSize) {
        break;
      }

      if (iteration === maxIterations) {
        backlogRemains = true;
      }
    }

    if (backlogRemains) {
      logger.warn(
        `⚠️ [CRON] Zombie account cleanup reached MAX_ITERATIONS limit (${maxIterations} batches / ${totalPurged} accounts). Backlog remains and will continue on next scheduled run.`
      );
    } else if (totalPurged > 0) {
      logger.info(`✅ [CRON] Cleanup complete: Purged ${totalPurged} unverified zombie accounts.`);
    }

    return { purgedCount: totalPurged, backlogRemains };
  } catch (error) {
    logger.error(`❌ [CRON] Zombie account cleanup failed: ${error.message}`);
    throw error;
  }
};

const startCleanupJob = () => {
  // ==========================================
  // 1. Daily Database Cleanup
  // ==========================================
  // Runs every day at 00:00 (Midnight)
  cron.schedule("0 0 * * *", async () => {
    try {
      logger.info("🧹 [CRON] Running daily database cleanup job...");

      // 🔥 Bounded Zombie Account Processing (SEC-02)
      await processUnverifiedZombieAccounts();

      // ==========================================
      // 🔥 Account Deletion Execution (User Module)
      // ==========================================
      // Find all accounts marked for deletion where the 30-day grace period has officially expired.
      // NOTE (Historical Message & Media Preservation):
      // Following messaging platform standards (WhatsApp, Telegram, Discord), deleting a user account
      // must NOT erase that user's historical conversations or attached media for the other chat participants.
      // Historical messages and their attached media remain intact in the chat database and Cloudinary.
      // Only account-level data (User, Settings, Sessions, Notifications, OTPs) and personal media
      // (avatar/cover image) are permanently purged here.
      const expiredAccounts = await User.find({ 
        isDeleted: true, 
        deletionScheduledAt: { $exists: true, $ne: null, $lte: new Date() } 
      }).select("_id avatar coverImage email avatarPublicId coverImagePublicId");

      if (expiredAccounts.length > 0) {
        const expiredIds = expiredAccounts.map(user => user._id);

        // 1. Emit permanent deletion event to trigger Cloudinary personal media cleanup in userEvents.js
        for (const user of expiredAccounts) {
          eventBus.emit(EVENT_CONSTANTS.USER.PERMANENTLY_DELETED, {
            userId: user._id.toString(),
            avatarPublicId: user.avatarPublicId || user.avatar || null,
            coverImagePublicId: user.coverImagePublicId || user.coverImage || null
          });
        }

        const expiredEmails = expiredAccounts.map(u => u.email).filter(Boolean);

        // 2. Cascade hard delete user account records and associated personal documents
        await Promise.all([
          User.deleteMany({ _id: { $in: expiredIds } }),
          Settings.deleteMany({ userId: { $in: expiredIds } }),
          Session.deleteMany({ userId: { $in: expiredIds } }),
          Notification.deleteMany({ recipientId: { $in: expiredIds } }),
          Otp.deleteMany({ $or: [{ userId: { $in: expiredIds } }, { email: { $in: expiredEmails } }] })
        ]);
        
        logger.info(`✅ [CRON] Purged ${expiredIds.length} accounts that exceeded their 30-day deletion grace period. Historical messages and attached media preserved.`);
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
        const tempFileCutoff = dateHelpers.subtractHours(APP_CONSTANTS.CLEANUP.TEMP_FILE_MAX_AGE_HOURS);
        
        // Swapped to for...of loop to correctly await the async file operations
        for (const file of files) {
          const filePath = path.join(tempDir, file);
          
          // Asynchronously check file stats
          const stats = await fs.promises.stat(filePath);
          
          // Delete files older than configured cutoff
          if (stats.mtime < tempFileCutoff) {
            // Asynchronously delete the file
            await fs.promises.unlink(filePath);
            deletedFiles++;
          }
        }
        if (deletedFiles > 0) logger.info(`✅ [CRON] Purged ${deletedFiles} orphaned temporary files.`);
      }

      // ==========================================
      // 🔥 Purge Expired GDPR Data Exports (> 24h) on Cloudinary
      // ==========================================
      const exportCutoff = dateHelpers.subtractHours(24);
      const { deletedCount: purgedExportsCount } = await CloudinaryService.purgeExpiredRawByPrefix({
        prefix: "samvox/exports/",
        cutoffDate: exportCutoff,
      });
      if (purgedExportsCount > 0) {
        logger.info(`✅ [CRON] Purged ${purgedExportsCount} expired GDPR export archives from Cloudinary.`);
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
      
      // Purge old read notifications (Older than 30 days)
      const thirtyDaysAgo = dateHelpers.subtractDays(APP_CONSTANTS.CLEANUP.RETENTION_DAYS);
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
      // 🔥 Phase 4: Soft-Delete Message Cleanup (collects & queues media before deletion)
      // ==========================================
      await processSoftDeletedMessages(thirtyDaysAgo);

      // ==========================================
      // 🔥 UPGRADED: Cascade Clear & Delete Groups
      // ==========================================
      const groupsToDelete = await Group.find({ 
        isDeleted: true, 
        updatedAt: { $lt: thirtyDaysAgo } 
      }).select('_id avatarPublicId');

      if (groupsToDelete.length > 0) {
        const groupIds = groupsToDelete.map(g => g._id);
        
        // Queue Cloudinary group avatar cleanup
        for (const group of groupsToDelete) {
          if (group.avatarPublicId) {
            await mediaQueue.add(JOBS.DELETE_GROUP_AVATAR, { publicId: group.avatarPublicId });
          }
        }

        // Find corresponding Group Chat containers
        const groupChats = await Chat.find({ groupId: { $in: groupIds } }).select('_id');
        const groupChatIds = groupChats.map(c => c._id);

        // 1. Find all messages with media attachments in these group chats
        const groupMessagesWithMedia = await Message.find({
          targetId: { $in: [...groupIds, ...groupChatIds] }
        }).lean();

        // 2. Extract and queue media in bounded chunks via DELETE_BULK_MEDIA
        const groupMediaFiles = extractBulkMessagesMedia(groupMessagesWithMedia);
        if (groupMediaFiles.length > 0) {
          const CHUNK_SIZE = APP_CONSTANTS.CLEANUP.MEDIA_CHUNK_SIZE;
          for (let i = 0; i < groupMediaFiles.length; i += CHUNK_SIZE) {
            await mediaQueue.add(JOBS.DELETE_BULK_MEDIA, {
              files: groupMediaFiles.slice(i, i + CHUNK_SIZE),
            });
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
          targetId: { $in: chatIds }
        }).lean();

        // 2. Extract and queue media via DELETE_BULK_MEDIA
        const chatMediaFiles = extractBulkMessagesMedia(chatMessagesWithMedia);
        if (chatMediaFiles.length > 0) {
          await mediaQueue.add(JOBS.DELETE_BULK_MEDIA, { files: chatMediaFiles });
        }

        // Step A: Clear all messages belonging to these chat containers using targetId/targetModel
        const clearedChatMsgs = await Message.deleteMany({ 
          targetId: { $in: chatIds },
          targetModel: APP_CONSTANTS.TARGET_MODELS.CHAT
        });
        if (clearedChatMsgs.deletedCount > 0) logger.info(`✅ [CRON] Cascade cleared ${clearedChatMsgs.deletedCount} messages from deleted chats.`);

        // Step B: Hard-delete the direct chat containers
        const deletedChatsResult = await Chat.deleteMany({ _id: { $in: chatIds } });
        logger.info(`✅ [CRON] Purged ${deletedChatsResult.deletedCount} permanently deleted direct chats (older than 30 days).`);
      }

      logger.info("✅ [CRON] Weekly cleanup complete. Storage optimized.");
    } catch (error) {
      logger.error(`❌ [CRON] Weekly cleanup failed: ${error.message}`);
    }
  });

  // ==========================================
  // 3. Disappearing Messages Cleanup
  // ==========================================
  // Runs every 10 minutes to process expired self-destructing messages
  cron.schedule("*/10 * * * *", async () => {
    try {
      await processDisappearingMessages();
    } catch (error) {
      logger.error(`❌ [CRON] Disappearing message cron execution failed: ${error.message}`);
    }
  });
};

startCleanupJob.processDisappearingMessages = processDisappearingMessages;
startCleanupJob.processSoftDeletedMessages = processSoftDeletedMessages;
startCleanupJob.processUnverifiedZombieAccounts = processUnverifiedZombieAccounts;
startCleanupJob.resolveMediaPublicId = resolveMediaPublicId;

module.exports = startCleanupJob;