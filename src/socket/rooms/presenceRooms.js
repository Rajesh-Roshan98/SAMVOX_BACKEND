const presenceRooms = {
  joinGlobalPresence: (socket) => {
    // Everyone joins this room to receive global online/offline status updates
    socket.join("global_presence");
  },
  
  joinPersonalRoom: (socket, userId) => {
    // Allows backend services to emit to ALL devices of a specific user safely
    socket.join(`user_${userId}`);
  }
};

module.exports = presenceRooms;