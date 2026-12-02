// 🔥 NEW: Imported Redis and Logger for background presence syncing
const { redisClient } = require("../cache/redisClient"); 
const logger = require("../config/loggerConfig");
const { SOCKET_EVENTS } = require("../constants");

// Map to track userId -> Map(socketId -> { socket, deviceId, sessionId })
const userSockets = new Map();

const SocketRegistry = {
  addSocket: (userId, socket) => {
    const uid = userId?.toString();
    if (!uid) return 0;
    const socketId = socket.id;

    if (!userSockets.has(uid)) {
      userSockets.set(uid, new Map());
    }

    userSockets.get(uid).set(socketId, {
      socket,
      deviceId: socket.deviceId,
      sessionId: socket.sessionId,
    });

    if (redisClient && redisClient.isReady) {
      redisClient.sAdd(`presence:${uid}`, socketId).catch((err) =>
        logger.error(`Redis Presence Add Error: ${err.message}`)
      );
      redisClient.expire(`presence:${uid}`, 86400).catch(() => {});
    }

    return userSockets.get(uid).size;
  },

  removeSocket: (userId, socketId) => {
    const uid = userId?.toString();
    if (!uid) return false;

    if (redisClient && redisClient.isReady) {
      redisClient.sRem(`presence:${uid}`, socketId).catch((err) =>
        logger.error(`Redis Presence Remove Error: ${err.message}`)
      );
    }

    if (userSockets.has(uid)) {
      const socketMap = userSockets.get(uid);

      if (!socketMap.has(socketId)) {
        return false;
      }

      socketMap.delete(socketId);

      if (socketMap.size === 0) {
        userSockets.delete(uid);
        return true;
      }
    }
    return false;
  },

  getSockets: (userId) => {
    const uid = userId?.toString();
    const socketMap = uid ? userSockets.get(uid) : null;
    return socketMap ? new Set(socketMap.keys()) : new Set();
  },

  isUserOnline: (userId) => {
    const uid = userId?.toString();
    return Boolean(uid && userSockets.has(uid));
  },

  getSocketCount: (userId) => {
    const uid = userId?.toString();
    return uid && userSockets.has(uid) ? userSockets.get(uid).size : 0;
  },

  refreshPresenceTTL: (userId) => {
    const uid = userId?.toString();
    if (uid && redisClient && redisClient.isReady && userSockets.has(uid)) {
      redisClient.expire(`presence:${uid}`, 86400).catch(() => {});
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
          redisClient.sRem(`presence:${uid}`, socketId).catch(() => {});
        }
      }
    }

    if (socketMap.size === 0) {
      userSockets.delete(uid);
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

    userSockets.delete(uid);

    if (redisClient && redisClient.isReady) {
      redisClient.del(`presence:${uid}`).catch(() => {});
    }
  }
};

module.exports = SocketRegistry;