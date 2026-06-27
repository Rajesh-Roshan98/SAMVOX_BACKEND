const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");
const cloudinary = require("../config/cloudinaryConfig");

const connection = { url: envConfig.redisUrl };

const mediaQueue = new Queue("MediaQueue", {
  connection,
  defaultJobOptions: {
    attempts: 2,
    backoff: { type: "fixed", delay: 10000 },
    removeOnComplete: true,
  },
});

const mediaWorker = new Worker(
  "MediaQueue",
  async (job) => {
    // Example Job: Deleting old files from Cloudinary
    if (job.name === "delete_old_avatar") {
      const { publicId } = job.data;
      logger.info(`🗑️ Deleting old media ${publicId} from Cloudinary...`);
      await cloudinary.uploader.destroy(publicId);
    }
  },
  { connection, concurrency: 3 },
);

mediaWorker.on("completed", (job) =>
  logger.info(`✅ Media job ${job.id} completed.`),
);
mediaWorker.on("failed", (job, err) =>
  logger.error(`❌ Media job ${job.id} failed: ${err.message}`),
);

module.exports = { mediaQueue };
