require("dotenv").config();
const http = require("http");
const app = require("./app");
const logger = require("./config/loggerConfig");
const { connectDB } = require("./config/dbConnect");
const { connectRedis, disconnectRedis } = require("./cache/redisClient");
const { initializeSocketServer } = require("./socket/socketServer");

// Uncaught Exception Handler (Catches synchronous errors outside Express)
process.on("uncaughtException", (err) => {
  logger.error(`UNCAUGHT EXCEPTION: ${err.message}`);
  process.exit(1);
});

const PORT = process.env.PORT || 5000;

// Create the HTTP server using the Express app
const server = http.createServer(app);

// Boot sequence
const startServer = async () => {
  try {
    // 1. Connect to Data Sources First
    await connectDB();
    await connectRedis();

    // 2. Initialize Socket.io ONLY after core services are ready
    initializeSocketServer(server);

    // 3. Start Listening to traffic
    server.listen(PORT, () => {
      logger.info(
        `🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`,
      );
    });
  } catch (error) {
    logger.error(`❌ Failed to start server: ${error.message}`);
    process.exit(1);
  }
};

startServer();

// Unhandled Rejection Handler (Catches async promise rejections outside Express)
process.on("unhandledRejection", (err) => {
  logger.error(`UNHANDLED REJECTION: ${err.message}`);
  server.close(() => {
    process.exit(1);
  });
});

// ==========================================
// 🔥 NEW: Graceful Shutdown Handlers
// ==========================================
const gracefulShutdown = async () => {
  logger.info("🛑 Shutting down server gracefully...");
  
  // 🔥 Safely disconnect from the cache to prevent data leaks
  await disconnectRedis();

  // Stop accepting new connections and finish existing ones
  server.close(() => {
    logger.info("✅ HTTP server closed.");
    process.exit(0); // Exit successfully
  });
};

// Listen for Ctrl+C (Terminal)
process.on("SIGINT", gracefulShutdown);

// Listen for Docker/Kubernetes shutdown signals
process.on("SIGTERM", gracefulShutdown);