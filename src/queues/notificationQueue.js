const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");

const connection = { url: envConfig.redisUrl };

const notificationQueue = new Queue("NotificationQueue", {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: true,
  },
});

const notificationWorker = new Worker(
  "NotificationQueue",
  async (job) => {
    const { userId, title, body, data } = job.data;
    
    // In the future, this is where you will integrate Firebase Cloud Messaging (FCM)
    // or Apple Push Notification Service (APNs).
    // Example: await fcm.send({ token: user.fcmToken, notification: { title, body } });

    logger.info(`🔔 Processed push notification for user ${userId}`);
  },
  { connection, concurrency: 10 } // Fan out up to 10 notifications at a time
);

notificationWorker.on("failed", (job, err) => logger.error(`❌ Notification job ${job.id} failed: ${err.message}`));

module.exports = { notificationQueue };