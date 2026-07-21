const chatRooms = {
  joinDirectChat: (socket, chatId) => {
    socket.join(chatId.toString());
  },
  leaveDirectChat: (socket, chatId) => {
    socket.leave(chatId.toString());
  }
};

module.exports = chatRooms;