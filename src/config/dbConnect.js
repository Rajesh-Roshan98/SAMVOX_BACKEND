const mongoose = require("mongoose");
const logger = require("./loggerConfig"); // 🔥 Integrated your custom Winston logger
const envConfig = require("./envConfig");


// Set strictQuery to true to prepare for Mongoose 7 changes
mongoose.set("strictQuery", true);

const connectWithRetry = async (retries = 5, delay = 3000) => {
  const DB_URL = envConfig.dbUrl; // Using your DB_URL variable
  if (!DB_URL) {
    logger.error("❌ DB_URL is not defined in environment variables!");
    throw new Error("DB_URL missing"); // 🔥 FIX 1: Fatal throw if no URL
  }

  // ✅ Reuse existing connection if already established
  if (mongoose.connection.readyState === 1) {
    logger.info("✅ Already connected to DB");
    return;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await mongoose.connect(DB_URL, {
        autoIndex: !envConfig.isProduction,
        serverSelectionTimeoutMS: 5000, // Fail early if it can't connect (5s instead of 30s)
        socketTimeoutMS: 45000,         // Close idle sockets after 45 seconds
        maxIdleTimeMS: 10000,           // Remove idle connections
        maxPoolSize: 10,                // Maximum DB connections
        minPoolSize: 2,                 // Keep 2 warm connections
      });
      logger.info("✅ DB Connected Successfully");
      return;
    } catch (err) {
      logger.error(`❌ DB connection attempt ${attempt} failed: ${err.message}`);
      if (attempt < retries) {
        logger.info(`⏳ Retrying in ${delay / 1000} seconds...`);
        await new Promise(res => setTimeout(res, delay));
      } else {
        logger.error("❌ All DB connection attempts failed!");
        throw err; // 🔥 FIX 2: Fatal throw to prevent index.js from starting the server
      }
    }
  }
};

// ==========================================
// 🔥 NEW: CONNECTION EVENTS
// ==========================================
mongoose.connection.on("connected", () => {
  // Note: Omitted console.log here to avoid duplicating your existing "✅ DB Connected Successfully" log
});

mongoose.connection.on("disconnected", () => {
  logger.warn("🔴 MongoDB Disconnected (Network Dropped)");
});

mongoose.connection.on("reconnected", () => {
  logger.info("🟡 MongoDB Reconnected (Network Restored)");
});

// 🔥 NEW: Added error listener to catch unexpected runtime database errors
mongoose.connection.on("error", (err) => {
  logger.error(`❌ MongoDB Error: ${err.message}`);
});

// 🔥 IMPROVED: EXPORT FLAG USING NATIVE MONGOOSE STATE
const getDBStatus = () => mongoose.connection.readyState === 1;

// ✅ FIXED EXPORT: Maps your function to the 'connectDB' name expected by index.js
module.exports = {
  connectDB: connectWithRetry,
  getDBStatus
};