// Map to track userId -> Set of socketIds
const userSockets = new Map();

const SocketRegistry = {
  addSocket: (userId, socketId) => {
    if (!userSockets.has(userId)) {
      userSockets.set(userId, new Set());
    }
    userSockets.get(userId).add(socketId);
  },

  removeSocket: (userId, socketId) => {
    if (userSockets.has(userId)) {
      const sockets = userSockets.get(userId);
      sockets.delete(socketId);
      
      // If the user closed their last active tab/device, clean up the map
      if (sockets.size === 0) {
        userSockets.delete(userId);
        return true; // Indicates the user is completely offline
      }
    }
    return false; // User still has other active devices
  },

  getSockets: (userId) => {
    return userSockets.get(userId) || new Set();
  },

  isUserOnline: (userId) => {
    return userSockets.has(userId);
  }
};

module.exports = SocketRegistry;