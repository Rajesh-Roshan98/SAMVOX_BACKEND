// 🔥 NEW: Imported Redis and Logger for background presence syncing
const { redisClient } = require("../cache/redisClient"); 
const logger = require("../config/loggerConfig");
const { SOCKET_EVENTS } = require("../constants");

// Map to track userId -> Map(socketId -> { socket, deviceId, sessionId })
const userSockets = new Map();

const SocketRegistry = {
  addSocket: (userId, socket) => {
    const socketId = socket.id;

    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Map());
    }

    // Store socket instance with device and session metadata
    userSockets.get(userId).set(socketId, {
      socket,
      deviceId: socket.deviceId,
      sessionId: socket.sessionId,
    });

    // Redis Presence Store (Background sync)
    if (redisClient && redisClient.isReady) {
      redisClient.sAdd(`presence:${userId}`, socketId).catch(err => 
        logger.error(`Redis Presence Add Error: ${err.message}`)
      );
      redisClient.expire(`presence:${userId}`, 86400).catch(() => {});
    }

    return userSockets.get(userId).size;
  },

  removeSocket: (userId, socketId) => {
    if (redisClient && redisClient.isReady) {
      redisClient.sRem(`presence:${userId}`, socketId).catch(err => 
        logger.error(`Redis Presence Remove Error: ${err.message}`)
      );
    }

    if (userSockets.has(userId)) {
      const socketMap = userSockets.get(userId);
      
      if (!socketMap.has(socketId)) {
        return false;
      }

      socketMap.delete(socketId);
      
      if (socketMap.size === 0) {
        userSockets.delete(userId);
        return true; // User is completely offline (last socket closed)
      }
    }
    return false; // User still has other active devices
  },

  getSockets: (userId) => {
    const socketMap = userSockets.get(userId);
    return socketMap ? new Set(socketMap.keys()) : new Set();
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
  },

  // ==========================================
  // 🔥 TARGETED REMOTE DISCONNECTIONS
  // ==========================================

  /**
   * Disconnects a specific device session for a user
   */
  disconnectDevice: (userId, deviceId) => {
    const uid = userId?.toString();
    const socketMap = userSockets.get(uid);
    if (!socketMap) return;

    for (const [socketId, entry] of socketMap.entries()) {
      if (entry.deviceId === deviceId || entry.sessionId === deviceId) {
        entry.socket.emit(SOCKET_EVENTS.SESSION_REVOKED, {
          reason: "This device session has been logged out or revoked."
        });
        entry.socket.disconnect(true);
        socketMap.delete(socketId);

        if (redisClient && redisClient.isReady) {
          redisClient.sRem(`presence:${uid}`, socketId).catch(() => {});
        }
      }
    }

    if (socketMap.size === 0) {
      userSockets.delete(uid);
    }
  },

  /**
   * Disconnects all other devices EXCEPT the preserved deviceId
   */
  disconnectOtherDevices: (userId, preservedDeviceId) => {
    const uid = userId?.toString();
    const socketMap = userSockets.get(uid);
    if (!socketMap) return;

    for (const [socketId, entry] of socketMap.entries()) {
      if (entry.deviceId !== preservedDeviceId) {
        entry.socket.emit(SOCKET_EVENTS.SESSION_REVOKED, {
          reason: "Your session was terminated remotely from another device."
        });
        entry.socket.disconnect(true);
        socketMap.delete(socketId);

        if (redisClient && redisClient.isReady) {
          redisClient.sRem(`presence:${userId}`, socketId).catch(() => {});
        }
      }
    }

    if (socketMap.size === 0) {
      userSockets.delete(userId);
    }
  },

  /**
   * Forcefully disconnects all sockets for a user across all devices
   */
  disconnectAll: (userId) => {
    const uid = userId?.toString();
    const socketMap = userSockets.get(uid);
    if (!socketMap) return;

    for (const [, entry] of socketMap.entries()) {
      entry.socket.emit(SOCKET_EVENTS.SESSION_REVOKED, {
        reason: "All active sessions have been terminated."
      });
      entry.socket.disconnect(true);
    }

    userSockets.delete(userId);

    if (redisClient && redisClient.isReady) {
      redisClient.del(`presence:${userId}`).catch(() => {});
    }
  }
};

module.exports = SocketRegistry;