// 🔥 NEW: Imported Redis and Logger for background presence syncing
const { redisClient } = require("../cache/redisClient"); 
const logger = require("../config/loggerConfig");

// Map to track userId -> Set of socketIds (Kept exactly as it was!)
const userSockets = new Map();

const SocketRegistry = {
  addSocket: (userId, socketId) => {
    // ==========================================
    // 1. EXACT EXISTING LOGIC (Synchronous)
    // ==========================================
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socketId);

    // ==========================================
    // 2. 🔥 TEACHER FIX: REDIS PRESENCE STORE
    // ==========================================
    // Fire-and-forget background task. Does not slow down the connection!
    if (redisClient && redisClient.isReady) {
      // Add socket to Redis Set
      redisClient.sAdd(`presence:${userId}`, socketId).catch(err => 
        logger.error(`Redis Presence Add Error: ${err.message}`)
      );
      // 🔥 The Magic Fix: Set a 24-hour expiration timer. 
      // If the server crashes, stale entries auto-delete!
      redisClient.expire(`presence:${userId}`, 86400).catch(() => {});
    }

    // 🔥 TEACHER FIX: Return the count of active sockets for this user
    // so onlineStatusHandler knows if this is the FIRST connection (count === 1)
    return userSockets.get(userId).size;
  },

  removeSocket: (userId, socketId) => {
    // ==========================================
    // 1. 🔥 TEACHER FIX: REDIS PRESENCE STORE
    // ==========================================
    // Remove from Redis in the background
    if (redisClient && redisClient.isReady) {
      redisClient.sRem(`presence:${userId}`, socketId).catch(err => 
        logger.error(`Redis Presence Remove Error: ${err.message}`)
      );
    }

    // ==========================================
    // 2. EXACT EXISTING LOGIC (Synchronous)
    // ==========================================
    if (userSockets.has(userId)) {
      const sockets = userSockets.get(userId);
      
      // ==========================================
      // 🔥 TEACHER FIX #1: RACE CONDITION GUARD
      // Prevents crashing or double-execution if two tabs disconnect simultaneously
      // ==========================================
      if (!sockets.has(socketId)) {
          return false;
      }

      sockets.delete(socketId);
      
      // If the user closed their last active tab/device, clean up the map
      if (sockets.size === 0) {
        userSockets.delete(userId);
        return true; // Indicates the user is completely offline (last socket closed)
      }
    }
    return false; // User still has other active devices
  },

  getSockets: (userId) => {
    // EXACT EXISTING LOGIC
    return userSockets.get(userId) || new Set();
  },

  isUserOnline: (userId) => {
    // EXACT EXISTING LOGIC
    return userSockets.has(userId);
  },

  // 🔥 TEACHER FIX: New helper to explicitly get the connection count
  getSocketCount: (userId) => {
    return userSockets.has(userId) ? userSockets.get(userId).size : 0;
  },

  // ==========================================
  // 🔥 TEACHER FIX #2: HEARTBEAT TTL REFRESH
  // Call this periodically or on ping/pong to keep sessions alive beyond 24 hours.
  // ==========================================
  refreshPresenceTTL: (userId) => {
    if (redisClient && redisClient.isReady && userSockets.has(userId)) {
      redisClient.expire(`presence:${userId}`, 86400).catch(() => {});
    }
  }
};

module.exports = SocketRegistry;