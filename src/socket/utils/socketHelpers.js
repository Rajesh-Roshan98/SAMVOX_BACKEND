const socketHelpers = {
  extractUserId: (socket) => socket.user?.userId,
  
  // Creates a unique, safe room name for 1-on-1 chats based on the two user IDs
  getDirectChatRoomName: (userId1, userId2) => {
    const ids = [userId1.toString(), userId2.toString()].sort();
    return `chat_${ids[0]}_${ids[1]}`;
  }
};

module.exports = socketHelpers;