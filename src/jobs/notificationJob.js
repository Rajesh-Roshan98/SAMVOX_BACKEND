const cron = require("node-cron");
const logger = require("../config/loggerConfig");
const features = require("../config/features");
const NotificationService = require("../services/notificationService");

const startNotificationJob = () => {
  // Runs every day at 09:00 UTC
  cron.schedule("0 9 * * *", async () => {
    try {
      // 🛑 Skip job if email dispatch is disabled or maintenance is active
      if (!features.enableEmails || features.globalMaintenance || features.modules?.notifications === false) {
        logger.info("⏸️ [CRON] Notification digest skipped (emails disabled or maintenance active).");
        return;
      }

      logger.info("📬 [CRON] Running 7-day inactivity re-engagement digest job...");

      // 🔥 Delegate all 11 business rules & emission to the service layer
      const result = await NotificationService.processWeeklyReEngagementDigests();

      logger.info(`✅ [CRON] 7-Day Inactivity Digest sweep completed. Candidates: ${result.processed}, Emitted: ${result.sent}`);
    } catch (error) {
      logger.error(`❌ [CRON] Notification digest job failed: ${error.message}`);
    }
  });
};

module.exports = startNotificationJob;