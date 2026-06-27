const chatRooms = {
  joinDirectChat: (socket, chatId) => {
    socket.join(`chat_${chatId}`);
  },
  leaveDirectChat: (socket, chatId) => {
    socket.leave(`chat_${chatId}`);
  }
};

module.exports = chatRooms;