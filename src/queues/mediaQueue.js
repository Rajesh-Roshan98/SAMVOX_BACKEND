const fs = require("fs"); // Added for future local file cleanup (e.g., fs.unlinkSync)
const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");
const CloudinaryService = require("../services/cloudinaryService");

// 🔥 Import the newly created queue constants
const { NAMES, JOBS } = require("../constants");

// Define variables in the outer scope so they can be exported at the bottom
let mediaQueue;
let mediaWorker;

if (envConfig.redisEnabled && envConfig.redisUrl && envConfig.redisUrl.trim() !== "") {
  // Shared Redis connection object for BullMQ
  const connection = { url: envConfig.redisUrl };

  mediaQueue = new Queue(NAMES.MEDIA, {
    connection,
    defaultJobOptions: {
      attempts: 2,
      backoff: { type: "fixed", delay: 10000 },
      removeOnComplete: true,
    },
  });

  mediaWorker = new Worker(
    NAMES.MEDIA,
    async (job) => {
      // Upgraded to a switch statement for clean scalability as you add more media tasks
      switch (job.name) {
        case JOBS.DELETE_AVATAR:
        case JOBS.DELETE_GROUP_AVATAR: { // 🔥 NEW: Seamlessly handles group avatars using identical logic
          const { publicId } = job.data;
          if (!publicId) {
            logger.warn(`⚠️ Media deletion skipped: No publicId provided for job ${job.id}`);
            break;
          }
          logger.info(`🗑️ Deleting old media ${publicId} from Cloudinary...`);
          await CloudinaryService.deleteFile(publicId);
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
        
        // Future cases (e.g., case "upload_chat_image": ...) will go here
        
        default:
          logger.warn(`⚠️ Unrecognized media job: ${job.name}`);
          break;
      }
    },
    // Concurrency is set to 3. If heavy video uploads crash the server later, drop this to 1 or 2.
    { connection, concurrency: 3 },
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
  // 🔥 THE MOCK QUEUE: Redundant startup warning removed to keep the console clean
  mediaQueue = {
    add: async (jobName, data) => {
      logger.info(`[MOCK QUEUE] Intercepted media job: ${jobName}. Executing immediately...`);
      try {
        // 🔥 NEW: Added group avatar support here too
        if (jobName === JOBS.DELETE_AVATAR || jobName === JOBS.DELETE_GROUP_AVATAR) {
          const { publicId } = data;
          if (!publicId) {
            logger.warn(`⚠️ [MOCK QUEUE] Media deletion skipped: No publicId provided.`);
            return;
          }
          logger.info(`🗑️ [MOCK QUEUE] Deleting old media ${publicId} from Cloudinary...`);
          await CloudinaryService.deleteFile(publicId);
          logger.info(`✅ [MOCK QUEUE] Media job completed.`);
        }
        // 🔥 NEW: Added Settings Module mock support
        else if (jobName === JOBS.PURGE_USER_MEDIA) {
          logger.info(`🧹 [MOCK QUEUE] Purging media cache simulated for user ${data.userId}...`);
        } 
        else {
          logger.warn(`⚠️ [MOCK QUEUE] Unrecognized media job: ${jobName}`);
        }
      } catch (error) {
        logger.error(`❌ [MOCK QUEUE] Failed media job: ${error.message}`);
      }
    }
  };
}

module.exports = { mediaQueue };