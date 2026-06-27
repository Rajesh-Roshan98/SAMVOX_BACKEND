const cron = require("node-cron");
const User = require("../models/User");
const logger = require("../config/loggerConfig");

const startCleanupJob = () => {
  // Runs every day at 00:00 (Midnight)
  cron.schedule("0 0 * * *", async () => {
    try {
      logger.info("🧹 [CRON] Running daily database cleanup job...");
      
      // Calculate exactly 24 hours ago
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      // 🔥 OPTIMIZATION: Delete unverified users to protect the 512MB limit
      const result = await User.deleteMany({
        isEmailVerified: false,
        createdAt: { $lt: oneDayAgo },
      });

      if (result.deletedCount > 0) {
        logger.info(`✅ [CRON] Cleanup complete: Purged ${result.deletedCount} unverified zombie accounts.`);
      } else {
        logger.info("✅ [CRON] Cleanup complete: No zombie accounts found.");
      }

    } catch (error) {
      logger.error(`❌ [CRON] Cleanup job failed: ${error.message}`);
    }
  });
};

module.exports = startCleanupJob;