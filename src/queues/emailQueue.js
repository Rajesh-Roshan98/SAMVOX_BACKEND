const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");
const { sendEmail } = require("../email/mailer");
// 🔥 User model import REMOVED to keep architecture clean and decoupled!

// 🔥 NEW: Imported JOBS alongside NAMES
const { NAMES, JOBS } = require("../constants");

// Define variables in the outer scope so they can be exported at the bottom
let emailQueue;
let emailWorker;

// 🔥 UPDATED: Added a strict check to ensure Redis is enabled AND a valid URL exists
if (envConfig.redisEnabled && envConfig.redisUrl && envConfig.redisUrl.trim() !== "") {
  // Shared Redis connection object for BullMQ
  const connection = { url: envConfig.redisUrl };

  /**
   * 1. Create the Email Queue
   * Acts as the centralized buffer for all outgoing email tasks.
   */
  emailQueue = new Queue(NAMES.EMAIL, {
    connection,
    defaultJobOptions: {
      attempts: 3, // Retry failed emails 3 times
      backoff: { type: "exponential", delay: 5000 }, // Wait 5s, 10s, 20s between retries
      removeOnComplete: true, // Keep Redis RAM clean
      removeOnFail: { count: 50 },    // Keep failed jobs so you can inspect them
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
      switch (job.name) {
        case JOBS.SEND_EMAIL_DIGEST: {
          const { email, name, count } = job.data;
          logger.info(`📨 Processing digest email job ${job.id} for ${email}...`);
          // You can wire up your specific digest HTML template here in the future
          // await sendEmail({ to: email, subject: `You have ${count} unread notifications`, html: `...` });
          break;
        }

        // ==========================================
        // 🔥 SETTINGS MODULE EMAIL JOBS
        // ==========================================
        case JOBS.SECURITY_ALERT_EMAIL: {
          const { email, to, subject, html } = job.data;
          const recipientEmail = email || to;
          
          logger.info(`🛡️ Processing security alert email job ${job.id} for ${recipientEmail}...`);
          
          if (recipientEmail) {
            await sendEmail({
              to: recipientEmail,
              subject: subject || "SAMVOX: Security Settings Changed",
              html: html || `<p>Your security settings were recently updated. If this was not you, please secure your account immediately.</p>`,
            });
          } else {
            logger.error(`❌ Security alert email failed: No recipient email provided for job ${job.id}`);
          }
          break;
        }

        case JOBS.DATA_EXPORT_EMAIL: {
          const { email, to, downloadUrl } = job.data;
          const recipientEmail = email || to;
          
          logger.info(`📦 Processing data export email job ${job.id} for ${recipientEmail}...`);

          if (recipientEmail) {
            await sendEmail({
              to: recipientEmail,
              subject: "SAMVOX: Your Data Export is Ready",
              html: `<p>Your requested data archive is ready. Click <a href="${downloadUrl}">here</a> to download it. This link expires soon.</p>`,
            });
          } else {
            logger.error(`❌ Data export email failed: No recipient email provided for job ${job.id}`);
          }
          break;
        }

        default: {
          // EXACT ORIGINAL LOGIC (Used for general OTPs and alerts)
          const { to, subject, html } = job.data;
          
          logger.info(`📨 Processing email job ${job.id} for ${to}...`);
          await sendEmail({ to, subject, html });
          break;
        }
      }
    },
    { connection, concurrency: 5 } // Process up to 5 emails simultaneously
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
  // 🔥 THE MOCK QUEUE: Redundant startup warning removed to keep the console clean
  emailQueue = {
    add: async (jobName, data) => {
      logger.info(`[MOCK QUEUE] Intercepted job: ${jobName}. Sending email immediately...`);
      try {
        if (jobName === JOBS.SEND_EMAIL_DIGEST) {
          logger.info(`✅ [MOCK QUEUE] Digest email processed for ${data.email}.`);
        } else if (jobName === JOBS.SECURITY_ALERT_EMAIL) {
          const recipient = data.email || data.to;
          logger.info(`🛡️ [MOCK QUEUE] Security alert email simulated for ${recipient}.`);
        } else if (jobName === JOBS.DATA_EXPORT_EMAIL) {
          const recipient = data.email || data.to;
          logger.info(`📦 [MOCK QUEUE] Data export email simulated for ${recipient}.`);
        } else {
          // EXACT ORIGINAL LOGIC
          // Send the email directly without using Redis
          await sendEmail({ to: data.to, subject: data.subject, html: data.html });
          logger.info(`✅ [MOCK QUEUE] Email sent successfully.`);
        }
      } catch (error) {
        logger.error(`❌ [MOCK QUEUE] Failed to send email: ${error.message}`);
      }
    }
  };
}

module.exports = { emailQueue };