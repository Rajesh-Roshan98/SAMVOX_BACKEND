const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");
const emailService = require("../services/emailService");
const { NAMES, JOBS, APP_CONSTANTS } = require("../constants");

// Define variables in the outer scope so they can be exported at the bottom
let emailQueue;
let emailWorker;

// 🔥 UPDATED: Added a strict check to ensure Redis is enabled AND a valid URL exists
if (envConfig.redisEnabled && envConfig.redisUrl && envConfig.redisUrl.trim() !== "") {
  // Shared Redis connection object for BullMQ (TLS + infinite retries for Upstash)
  const connection = {
    url: envConfig.redisUrl,
    maxRetriesPerRequest: null,
    ...(envConfig.redisUrl.startsWith("rediss://") ? { tls: {} } : {}),
  };

  /**
   * 1. Create the Email Queue
   * Acts as the centralized buffer for all outgoing email tasks.
   */
  emailQueue = new Queue(NAMES.EMAIL, {
    connection,
    defaultJobOptions: {
      attempts: APP_CONSTANTS.QUEUE.ATTEMPTS, // Retry failed emails using central constant
      backoff: { type: "exponential", delay: APP_CONSTANTS.QUEUE.EMAIL_BACKOFF_DELAY_MS }, // Exponential backoff from constants
      removeOnComplete: true, // Keep Redis RAM clean
      removeOnFail: { count: APP_CONSTANTS.QUEUE.FAILED_JOBS_RETENTION }, // Keep failed jobs per constant limit
    },
  });

  /**
   * 2. Create the Email Worker
   * The background process that pulls jobs from Redis and dispatches them via the mailer.
   */
  emailWorker = new Worker(
    NAMES.EMAIL,
    async (job) => {
      // 🔥 UPGRADED: Added a scalable switch statement for different email templates,
      // while keeping your exact original logic as the default fallback!
      // 🔥 UPDATED: Elegantly delegating all HTML compilation to emailService.js
      switch (job.name) {
        case JOBS.WELCOME_EMAIL:
          await emailService.sendWelcomeEmail(job.data);
          break;

        case JOBS.OTP_EMAIL:
          await emailService.sendOtpEmail(job.data);
          break;

        case JOBS.PASSWORD_RESET_EMAIL:
          await emailService.sendPasswordResetEmail(job.data);
          break;

        case JOBS.SECURITY_ALERT_EMAIL:
        case JOBS.LOGIN_ALERT_EMAIL:
          await emailService.sendSecurityAlertEmail(job.data);
          break;

        case JOBS.ACCOUNT_DELETION_EMAIL:
          await emailService.sendAccountDeletionEmail(job.data);
          break;

        case JOBS.ACCOUNT_RESTORED_EMAIL:
          await emailService.sendAccountRestoredEmail(job.data);
          break;

        case JOBS.DATA_EXPORT_EMAIL:
          await emailService.sendDataExportEmail(job.data);
          break;

        case JOBS.GROUP_INVITE_EMAIL:
          await emailService.sendGroupInviteEmail(job.data);
          break;
        
        // 🔥 7-Day Inactivity & Activity Digest Email Worker
        case JOBS.SEND_EMAIL_DIGEST:
          await emailService.sendDigestEmail(job.data);
          break;

        case JOBS.CONTACT_INQUIRY_EMAIL:
          await emailService.sendContactInquiryEmail(job.data);
          break;

        case JOBS.CONTACT_AUTOREPLY_EMAIL:
          await emailService.sendContactAutoReplyEmail(job.data);
          break;

        default: {
          // Backup fallback for raw HTML pushes
          await emailService.sendCustomEmail(job.data);
          break;
        }
      }
    },
    { connection, concurrency: 5, drainDelay: 30000, stalledInterval: 300000 } // Process up to 5 emails simultaneously; poll every 30s when idle
  );

  /**
   * 3. Listen for Lifecycle Events
   * Logs the success or failure of jobs for production monitoring.
   */
  emailWorker.on("completed", (job) => logger.info(`✅ Email job ${job.id} completed successfully.`));
  emailWorker.on("failed", (job, err) => logger.error(`❌ Email job ${job.id} failed: ${err.message}`));

  // 🔥 THE FIX FOR THE CRASH: Catch network connection drops gracefully instead of shutting down Node
  emailWorker.on("error", (err) => logger.error(`⚠️ EmailWorker Redis Error: ${err.message}`));
  emailQueue.on("error", (err) => logger.error(`⚠️ EmailQueue Redis Error: ${err.message}`));

} else {
  // 🔥 THE MOCK QUEUE: Delegates to emailService when Redis is disabled
  emailQueue = {
    add: async (jobName, data) => {
      logger.info(`[MOCK QUEUE] Intercepted job: ${jobName}. Delegating to EmailService...`);
      try {
        switch (jobName) {
          case JOBS.WELCOME_EMAIL:
            await emailService.sendWelcomeEmail(data); break;
            
          case JOBS.OTP_EMAIL:
            await emailService.sendOtpEmail(data); break;

          case JOBS.PASSWORD_RESET_EMAIL:
            await emailService.sendPasswordResetEmail(data); break;

          case JOBS.SECURITY_ALERT_EMAIL:
          case JOBS.LOGIN_ALERT_EMAIL:
            await emailService.sendSecurityAlertEmail(data); break;

          case JOBS.ACCOUNT_DELETION_EMAIL:
            await emailService.sendAccountDeletionEmail(data); break;

          case JOBS.ACCOUNT_RESTORED_EMAIL:
            await emailService.sendAccountRestoredEmail(data); break;

          case JOBS.DATA_EXPORT_EMAIL:
            await emailService.sendDataExportEmail(data); break;

          case JOBS.GROUP_INVITE_EMAIL:
            await emailService.sendGroupInviteEmail(data); break;

          // 🔥 NEW: Route the Notification Digest emails in the Mock Queue
          case JOBS.SEND_EMAIL_DIGEST:
            await emailService.sendDigestEmail(data); break;

          case JOBS.CONTACT_INQUIRY_EMAIL:
            await emailService.sendContactInquiryEmail(data); break;

          case JOBS.CONTACT_AUTOREPLY_EMAIL:
            await emailService.sendContactAutoReplyEmail(data); break;

          default:
            await emailService.sendCustomEmail(data);
            break;
        }
      } catch (error) {
        logger.error(`❌ [MOCK QUEUE] Failed to send email: ${error.message}`);
      }
    }
  };
}

module.exports = { emailQueue };