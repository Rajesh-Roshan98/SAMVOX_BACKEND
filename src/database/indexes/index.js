// src/database/indexes/index.js
const mongoose = require("mongoose");
const logger = require("../../config/loggerConfig");

// Import all collection index initializers
const setupAuthIndexes = require("./authIndexes");
const setupChatIndexes = require("./chatIndexes");
const setupGroupIndexes = require("./groupIndexes");
const setupMessageIndexes = require("./messageIndexes");
const setupNotificationIndexes = require("./notificationIndexes");
const setupSettingsIndexes = require("./settingsIndexes");
const setupUserIndexes = require("./userIndexes");

/**
 * Master Index Initializer
 * Synchronizes and builds all MongoDB collection indexes during server boot.
 */
const initializeIndexes = async () => {
  try {
    logger.info("⏳ Building and syncing database indexes...");

    // Run index setup sequentially to prevent overwhelming the MongoDB connection pool on boot
    await setupUserIndexes(mongoose);
    await setupAuthIndexes(mongoose);
    await setupChatIndexes(mongoose);
    await setupGroupIndexes(mongoose);
    await setupMessageIndexes(mongoose);
    await setupSettingsIndexes(mongoose);
    await setupNotificationIndexes(mongoose);

    logger.info("✅ All database indexes synced successfully.");
  } catch (error) {
    // Log the error but do not crash the process; allows the server to remain functional
    logger.error(`❌ Error while building database indexes: ${error.message}`);
  }
};

module.exports = initializeIndexes;