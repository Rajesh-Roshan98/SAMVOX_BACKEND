const groupRooms = {
  joinGroup: (socket, groupId) => {
    socket.join(`group_${groupId}`);
  },
  leaveGroup: (socket, groupId) => {
    socket.leave(`group_${groupId}`);
  }
};

module.exports = groupRooms;