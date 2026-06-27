const startCleanupJob = require("./cleanupJob");
const startNotificationJob = require("./notificationJob");
const logger = require("../config/loggerConfig");

/**
 * Initializes all scheduled cron jobs for the application.
 * This should be called once in app.js or index.js after the database connects.
 */
const initializeJobs = () => {
  logger.info("⏳ Initializing scheduled Cron Jobs...");
  
  startCleanupJob();
  startNotificationJob();
  
  logger.info("✅ All Cron Jobs scheduled successfully.");
};

module.exports = initializeJobs;