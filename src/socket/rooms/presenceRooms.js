const { APP_CONSTANTS } = require("../../constants");

const presenceRooms = {
  joinGlobalPresence: (socket) => {
    if (!socket) return;
    const room = APP_CONSTANTS.SOCKET_ROOMS.GLOBAL_PRESENCE;
    
    // 🔥 CONSISTENCY FIX: Prevent duplicate joins
    if (!socket.rooms.has(room)) {
      // Everyone joins this room to receive global online/offline status updates
      socket.join(room);
    }
  },
  
  joinPersonalRoom: (socket, userId) => {
    if (!socket || !userId) return;
    const room = `user_${userId}`;
    
    // 🔥 CONSISTENCY FIX: Prevent duplicate joins
    if (!socket.rooms.has(room)) {
      // Allows backend services to emit to ALL devices of a specific user safely
      socket.join(room);
    }
  },

  leavePersonalRoom: (socket, userId) => {
    if (!socket || !userId) return;
    const room = `user_${userId}`;
    
    // 🔥 CONSISTENCY FIX: Prevent duplicate leaves
    if (socket.rooms.has(room)) {
      socket.leave(room);
    }
  }
};

module.exports = presenceRooms;