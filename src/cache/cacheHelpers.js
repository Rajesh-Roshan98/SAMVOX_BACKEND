const { redisClient } = require("./redisClient");
const logger = require("../config/loggerConfig");

/**
 * Safely fetches and parses data from the cache.
 * @param {string} key - The Redis key
 * @returns {Promise<any|null>} - The parsed data, or null if not found/error
 */
const getCache = async (key) => {
  if (!redisClient.isReady) return null; // Bypass if Redis is down

  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    logger.error(`Cache GET Error for key [${key}]: ${error.message}`);
    return null;
  }
};

/**
 * Safely stringifies and stores data in the cache with an expiration.
 * @param {string} key - The Redis key
 * @param {any} value - The data to store (will be JSON stringified)
 * @param {number} ttlSeconds - Time to live in seconds (default: 1 hour)
 */
const setCache = async (key, value, ttlSeconds = 3600) => { // 🔥 Restored to a generic default
  if (!redisClient.isReady) return; // Bypass if Redis is down

  try {
    const stringifiedValue = JSON.stringify(value);
    await redisClient.setEx(key, ttlSeconds, stringifiedValue);
  } catch (error) {
    logger.error(`Cache SET Error for key [${key}]: ${error.message}`);
  }
};

/**
 * Removes a specific key from the cache.
 * @param {string} key - The Redis key
 */
const deleteCache = async (key) => {
  if (!redisClient.isReady) return;

  try {
    await redisClient.del(key);
  } catch (error) {
    logger.error(`Cache DEL Error for key [${key}]: ${error.message}`);
  }
};

/**
 * Clears multiple keys based on a pattern using non-blocking SCAN.
 * @param {string} pattern - The matching pattern (e.g., "user:profile:*")
 */
const deleteCachePattern = async (pattern) => {
  if (!redisClient.isReady) return;

  try {
    const keys = [];
    // 🔥 Non-blocking scanIterator preserved perfectly
    for await (const key of redisClient.scanIterator({ MATCH: pattern })) {
      keys.push(key);
    }
    
    if (keys.length > 0) {
      // 🔥 P3 FIX: Used the spread operator (...) to pass keys as individual arguments
      await redisClient.del(...keys);
    }
  } catch (error) {
    logger.error(`Cache Pattern DEL Error [${pattern}]: ${error.message}`);
  }
};

// ==========================================
// 🔥 NEW: Rate Limiting Helpers
// ==========================================

/**
 * Increments a key's value by 1 in Redis. Creates the key if it doesn't exist.
 * @param {string} key - The Redis key
 * @returns {Promise<number>} - The new incremented value, or 0 on error
 */
const incrementCache = async (key) => {
  if (!redisClient.isReady) return 0;
  
  try {
    return await redisClient.incr(key);
  } catch (error) {
    logger.error(`Cache INCR Error for key [${key}]: ${error.message}`);
    return 0;
  }
};

/**
 * Sets a timeout on key. After the timeout has expired, the key will automatically be deleted.
 * @param {string} key - The Redis key
 * @param {number} seconds - Time to live in seconds
 */
const expireCache = async (key, seconds) => {
  if (!redisClient.isReady) return;

  try {
    await redisClient.expire(key, seconds);
  } catch (error) {
    logger.error(`Cache EXPIRE Error for key [${key}]: ${error.message}`);
  }
};

/**
 * 🔥 NEW: Atomic Increment with Expiry (Teacher's Recommendation)
 * Bundles INCR and EXPIRE into a single unbreakable Redis transaction.
 * Prevents race conditions where a key might get stuck without a TTL.
 * 
 * @param {string} key - The Redis key
 * @param {number} ttlSeconds - Time to live in seconds
 * @returns {Promise<number>} - The new incremented value, or 0 on error
 */
const incrementWithExpiry = async (key, ttlSeconds) => {
  if (!redisClient.isReady) return 0;
  
  try {
    // MULTI starts a transaction. EXEC runs them all atomically.
    const results = await redisClient
      .multi()
      .incr(key)
      .expire(key, ttlSeconds)
      .exec();
      
    // results[0] contains the output of the first command (incr)
    return results[0];
  } catch (error) {
    logger.error(`Cache Atomic INCR/EXPIRE Error [${key}]: ${error.message}`);
    return 0;
  }
};

module.exports = {
  getCache,
  setCache,
  deleteCache,
  deleteCachePattern,
  incrementCache, // 🔥 Exported safely
  expireCache,    // 🔥 Exported safely
  incrementWithExpiry // 🔥 Export the new atomic helper
};