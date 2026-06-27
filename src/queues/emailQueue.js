const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");
const { sendEmail } = require("../email/mailer");

// Shared Redis connection object for BullMQ
const connection = { url: envConfig.redisUrl };

// 1. Create the Queue
const emailQueue = new Queue("EmailQueue", {
  connection,
  defaultJobOptions: {
    attempts: 3, // Retry failed emails 3 times
    backoff: { type: "exponential", delay: 5000 }, // Wait 5s, 10s, 20s between retries
    removeOnComplete: true, // Keep Redis RAM clean
    removeOnFail: false,    // Keep failed jobs so you can inspect them
  },
});

// 2. Create the Worker (The background process that actually does the job)
const emailWorker = new Worker(
  "EmailQueue",
  async (job) => {
    const { to, subject, html } = job.data;
    
    logger.info(`📨 Processing email job ${job.id} for ${to}...`);
    await sendEmail({ to, subject, html });
  },
  { connection, concurrency: 5 } // Process up to 5 emails simultaneously
);

// 3. Listen for events
emailWorker.on("completed", (job) => logger.info(`✅ Email job ${job.id} completed successfully.`));
emailWorker.on("failed", (job, err) => logger.error(`❌ Email job ${job.id} failed: ${err.message}`));

module.exports = { emailQueue };