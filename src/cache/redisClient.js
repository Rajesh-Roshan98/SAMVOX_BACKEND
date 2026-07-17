const { createClient } = require("redis");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");

// 🔥 Import the newly created queue constants for Redis status
const { REDIS_STATUS } = require("../constants");

// Create the client
const redisClient = createClient({
  url: envConfig.redisUrl,
  // 🔥 IMPROVEMENT 1: Disable native auto-reconnect to use custom retry loop
  socket: {
    reconnectStrategy: false,
  },
});

// Event Listeners
redisClient.on("error", (err) => {
  // 🔥 IMPROVEMENT 3: Deep error inspection for missing messages
  logger.error(
    `❌ Redis Error: ${
      err?.message ||
      err?.code ||
      String(err)
    }`
  );
});
// (Removed 'reconnecting' event per Step 2)
redisClient.on("connect", () => logger.info("🟡 Redis socket established"));
redisClient.on("ready", () => logger.info("✅ Redis Client Ready & Connected"));
redisClient.on("end", () => logger.warn("🔴 Redis Connection Closed"));

// Initialization function to be called in your server startup file
const connectRedis = async (retries = 5, delay = 3000) => {
  // 🔥 NEW: Explicit feature flag check to completely bypass Redis
  if (!envConfig.redisEnabled) {
    logger.warn(
      "⚠️ Redis is disabled"
    );
    return;
  }

  // Redis disabled (Missing URL fallback)
  if (
    !envConfig.redisUrl ||
    envConfig.redisUrl.trim() === ""
  ) {
    logger.warn(
      "⚠️ REDIS_URL missing. Redis caching disabled."
    );
    return;
  }

  // Already connected
  if (redisClient.isOpen) {
    logger.info("✅ Redis already connected");
    return;
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      logger.info(
        `🟡 Connecting to Redis (Attempt ${attempt}/${retries})`
      );

      await redisClient.connect();

      logger.info(
        "✅ Redis Connected Successfully"
      );

      return;
    } catch (err) {
      // 🔥 IMPROVEMENT 4: Deep error inspection for missing messages
      logger.error(
        `❌ Redis connection attempt ${attempt} failed: ${
          err?.message ||
          err?.code ||
          "Unknown Redis Error"
        }`
      );

      if (attempt < retries) {
        logger.info(
          `⏳ Retrying Redis in ${delay / 1000} seconds...`
        );

        await new Promise((resolve) =>
          setTimeout(resolve, delay)
        );
      } else {
        logger.error(
          "❌ All Redis connection attempts failed!"
        );

        logger.warn(
          "⚠️ Application will continue without Redis caching."
        );

        return;
      }
    }
  }
};

// 🔥 UPDATED: Returns explicit string states using the constants for the health controller
const getRedisStatus = () => {
  if (!envConfig.redisEnabled) {
    return REDIS_STATUS.DISABLED; // Previously returned "Disabled" directly
  }

  return redisClient.isOpen && redisClient.isReady
    ? REDIS_STATUS.CONNECTED      // Previously returned "Connected" directly
    : REDIS_STATUS.DISCONNECTED;  // Previously returned "Disconnected" directly
};

const disconnectRedis = async () => {
  try {
    if (redisClient.isOpen) {
      await redisClient.quit();

      logger.info(
        "✅ Redis disconnected successfully"
      );
    }
  } catch (error) {
    logger.error(
      `❌ Redis disconnect failed: ${error.message || error?.code || String(error)}`
    );
  }
};

module.exports = {
  redisClient,
  connectRedis,
  disconnectRedis,
  getRedisStatus,
};