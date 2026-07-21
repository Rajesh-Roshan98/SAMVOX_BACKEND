const groupRooms = {
  joinGroup: (socket, groupId) => {
    socket.join(groupId.toString());
  },
  leaveGroup: (socket, groupId) => {
    socket.leave(groupId.toString());
  }
};

module.exports = groupRooms;