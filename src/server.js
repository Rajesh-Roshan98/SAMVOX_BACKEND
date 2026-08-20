require("dotenv").config();
const http = require("http");
const mongoose = require("mongoose"); // 🔥 Added to allow graceful database disconnection
const app = require("./app");
const logger = require("./config/loggerConfig");
const { connectDB } = require("./config/dbConnect");
const validateEnv = require("./config/validateEnv");
const { connectRedis, disconnectRedis } = require("./cache/redisClient");
const { initializeSocketServer } = require("./socket/socketServer");
const initializeJobs = require("./jobs/index");
const initializeEvents = require("./events/index");
const initializeIndexes = require("./database/indexes/index");

/**
 * Uncaught Exception Handler
 * Catches synchronous errors outside of Express to prevent silent crashes.
 */
process.on("uncaughtException", (err) => {
  logger.error(`UNCAUGHT EXCEPTION: ${err.message}`);
  process.exit(1);
});

const PORT = process.env.PORT || 5000;

// Create the core HTTP server wrapping the Express application
const server = http.createServer(app);

/**
 * Server Boot Sequence
 * Ensures all critical infrastructure (DB, Cache, Sockets) is ready before accepting traffic.
 */
const startServer = async () => {
  try {
    // 0. 🔥 Validate configuration FIRST before connecting to any data sources
    validateEnv();
    // 1. Connect to Data Sources First
    await connectDB();
    await connectRedis();

    await initializeIndexes();

    // 2. Initialize Event Listeners and Scheduled Cron Jobs AFTER data sources are ready
    initializeEvents();
    initializeJobs();

    // 3. Initialize Socket.io ONLY after core services are ready
    initializeSocketServer(server);

    // 4. Start Listening to traffic
    server.listen(PORT, () => {
      logger.info(
        `🚀 Server running in ${process.env.NODE_ENV || "development"} mode on port ${PORT}`
      );
    });
  } catch (error) {
    logger.error(`❌ Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

// Execute the boot sequence
startServer();

/**
 * Unhandled Rejection Handler
 * Catches asynchronous promise rejections outside of Express middleware.
 */
process.on("unhandledRejection", (err) => {
  logger.error(`UNHANDLED REJECTION: ${err.message}`);
  server.close(() => {
    process.exit(1);
  });
});

// ==========================================
// 🔥 Graceful Shutdown Handlers
// ==========================================
const gracefulShutdown = async () => {
  logger.info("🛑 Shutting down server gracefully...");

  // 🔥 FAILSAFE: Force exit if hanging background tasks block shutdown for more than 2 seconds
  const forceExitTimer = setTimeout(() => {
    logger.warn("⚠️ Shutdown timed out. Forcing process termination.");
    process.kill(process.pid, 'SIGKILL'); // Hard kill bypasses hanging sockets
  }, 2000);

  // Unreference the timer so it doesn't prevent a normal, clean exit if things finish early
  forceExitTimer.unref();

  try {
    // Safely disconnect from the cache
    await disconnectRedis();

    // Safely disconnect from the database to release connection pools
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.close();
      logger.info("✅ MongoDB connection closed.");
    }
  } catch (err) {
    logger.error(`Error during graceful shutdown cleanup: ${err.message}`);
  }

  // Stop accepting new connections and finish existing ones
  server.close(() => {
    logger.info("✅ HTTP server closed.");
    process.exit(0); // Exit successfully
  });
};

// Listen for Ctrl+C (Terminal/Local environment)
process.on("SIGINT", gracefulShutdown);

// Listen for Docker/Kubernetes scaling or shutdown signals
process.on("SIGTERM", gracefulShutdown);