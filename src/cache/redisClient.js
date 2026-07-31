const { createClient } = require("redis");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");

// 🔥 Import the newly created queue constants for Redis status
const { REDIS_STATUS } = require("../constants");

// Create the client
const redisClient = createClient({
  url: envConfig.redisUrl,
  // 🔥 TEACHER'S FIX: Native Reconnect Strategy replaces custom loop
  socket: {
    reconnectStrategy: (retries) => {
      return Math.min(retries * 1000, 10000);
    },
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

// 🔥 RESTORED: Now that native reconnect is active, this event will fire during background retries
redisClient.on("reconnecting", () => logger.info("🟡 Redis is attempting to reconnect in the background..."));
redisClient.on("connect", () => logger.info("🟡 Redis socket established"));
redisClient.on("ready", () => logger.info("✅ Redis Client Ready & Connected"));
redisClient.on("end", () => logger.warn("🔴 Redis Connection Closed"));

// Initialization function to be called in your server startup file
const connectRedis = async () => {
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

  try {
    logger.info("🟡 Initializing Redis connection...");
    
    // 🔥 TEACHER'S FIX: The custom retry loop is removed.
    // The native client handles retries automatically based on the reconnectStrategy above!
    await redisClient.connect();
    
  } catch (err) {
    // 🔥 IMPROVEMENT 4: Deep error inspection for missing messages
    logger.error(
      `❌ Redis connection failed to initialize: ${
        err?.message ||
        err?.code ||
        "Unknown Redis Error"
      }`
    );
    logger.warn("⚠️ Application will continue. Redis will retry in the background automatically.");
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