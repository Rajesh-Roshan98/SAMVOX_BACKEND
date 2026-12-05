const fs = require("fs"); // Added for future local file cleanup (e.g., fs.unlinkSync)
const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");
const CloudinaryService = require("../services/cloudinaryService");

// 🔥 Import the newly created queue constants
const { NAMES, JOBS, APP_CONSTANTS } = require("../constants");

// Define variables in the outer scope so they can be exported at the bottom
let mediaQueue;
let mediaWorker;

if (envConfig.redisEnabled && envConfig.redisUrl && envConfig.redisUrl.trim() !== "") {
  // Shared Redis connection object for BullMQ (TLS + infinite retries for Upstash)
  const connection = {
    url: envConfig.redisUrl,
    maxRetriesPerRequest: null,
    ...(envConfig.redisUrl.startsWith("rediss://") ? { tls: {} } : {}),
  };

  mediaQueue = new Queue(NAMES.MEDIA, {
    connection,
    defaultJobOptions: {
      attempts: APP_CONSTANTS.QUEUE.ATTEMPTS,
      backoff: { type: "exponential", delay: APP_CONSTANTS.QUEUE.BACKOFF_DELAY_MS },
      removeOnComplete: true,
    },
  });

  mediaWorker = new Worker(
    NAMES.MEDIA,
    async (job) => {
      switch (job.name) {
        case JOBS.DELETE_MEDIA: {
          const { publicId, resourceType = APP_CONSTANTS.RESOURCE_TYPES.IMAGE } = job.data;
          logger.info(`🗑️ BullMQ worker processing media deletion: ${publicId} [${resourceType}]`);
          const result = await CloudinaryService.deleteMedia({ publicId, resourceType });
          return result;
        }

        case JOBS.DELETE_BULK_MEDIA: {
          const { files = [] } = job.data;
          logger.info(`🗑️ BullMQ worker processing bulk media deletion for ${files.length} items`);
          const result = await CloudinaryService.deleteBulkMedia(files);
          return result;
        }

        case JOBS.DELETE_AVATAR:
        case JOBS.DELETE_GROUP_AVATAR: { // 🔥 Preserves backward compatibility
          const { publicId, resourceType = "image" } = job.data;
          if (!publicId) {
            logger.warn(`⚠️ Media deletion skipped: No publicId provided for job ${job.id}`);
            break;
          }
          logger.info(`🗑️ Deleting old media ${publicId} from Cloudinary...`);
          await CloudinaryService.deleteFile(publicId, resourceType);
          break;
        }

        // 🔥 Phase 2/3 Video Processing & Thumbnail Generation
        case JOBS.PROCESS_THUMBNAIL: {
          const { fileUrl, publicId, targetId } = job.data;
          logger.info(`🎬 Processing video thumbnail for target ${targetId} (Public ID: ${publicId})`);
          // Future Phase 2: Generate thumbnail via Cloudinary transformations or ffmpeg
          break;
        }

        // ==========================================
        // 🔥 SETTINGS MODULE JOBS
        // ==========================================
        case JOBS.PURGE_USER_MEDIA: {
          const { userId } = job.data;
          logger.info(`🧹 Purging media cache for user ${userId}...`);
          // Future Cloudinary folder/file purge logic goes here
          break;
        }

        default:
          logger.warn(`⚠️ Unrecognized media job: ${job.name}`);
          break;
      }
    },
    { connection, concurrency: 5, drainDelay: 30000, stalledInterval: 300000 } // Process up to 5 emails simultaneously; poll every 30s when idle
  );

  mediaWorker.on("completed", (job) =>
    logger.info(`✅ Media job ${job.id} completed.`),
  );
  mediaWorker.on("failed", (job, err) =>
    logger.error(`❌ Media job ${job.id} failed: ${err.message}`),
  );

  // 🔥 THE FIX FOR THE CRASH: Catch network connection drops gracefully instead of shutting down Node
  mediaWorker.on("error", (err) => logger.error(`⚠️ MediaWorker Redis Error: ${err.message}`));
  mediaQueue.on("error", (err) => logger.error(`⚠️ MediaQueue Redis Error: ${err.message}`));

} else {
  // 🔥 THE MOCK QUEUE: Fallback when Redis is disabled/unavailable
  mediaQueue = {
    add: async (jobName, data = {}) => {
      logger.info(`[MOCK QUEUE] Intercepted media job: ${jobName}. Executing immediately...`);
      try {
        switch (jobName) {
          case JOBS.DELETE_MEDIA: {
            const { publicId, resourceType = "image" } = data;
            logger.info(`🗑️ [MOCK QUEUE] Deleting media ${publicId} [${resourceType}]...`);
            const result = await CloudinaryService.deleteMedia({ publicId, resourceType });
            logger.info(`✅ [MOCK QUEUE] Media job completed.`);
            return result;
          }

          case JOBS.DELETE_BULK_MEDIA: {
            const { files = [] } = data;
            logger.info(`🗑️ [MOCK QUEUE] Bulk deleting ${files.length} media items...`);
            const result = await CloudinaryService.deleteBulkMedia(files);
            logger.info(`✅ [MOCK QUEUE] Bulk media job completed.`);
            return result;
          }

          case JOBS.DELETE_AVATAR:
          case JOBS.DELETE_GROUP_AVATAR: {
            const { publicId, resourceType = "image" } = data;
            if (!publicId) {
              logger.warn(`⚠️ [MOCK QUEUE] Media deletion skipped: No publicId provided.`);
              return;
            }
            logger.info(`🗑️ [MOCK QUEUE] Deleting old media ${publicId} (${resourceType}) from Cloudinary...`);
            await CloudinaryService.deleteFile(publicId, resourceType);
            logger.info(`✅ [MOCK QUEUE] Media job completed.`);
            break;
          }

          case JOBS.PROCESS_THUMBNAIL: {
            logger.info(`🎬 [MOCK QUEUE] Simulated video thumbnail processing for target: ${data.targetId}`);
            break;
          }

          case JOBS.PURGE_USER_MEDIA: {
            logger.info(`🧹 [MOCK QUEUE] Purging media cache simulated for user: ${data.userId}`);
            break;
          }

          default: {
            logger.warn(`⚠️ [MOCK QUEUE] Unrecognized media job: ${jobName}`);
            break;
          }
        }
      } catch (error) {
        logger.error(`❌ [MOCK QUEUE] Failed media job: ${error.message}`);
        throw error;
      }
    }
  };
}

module.exports = { mediaQueue, mediaWorker };