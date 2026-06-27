const EMITTERS = require("../utils/emitters");

const typingHandler = (io, socket) => {
  // Listen for the client telling us they are typing
  socket.on(EMITTERS.TYPING_START, ({ targetId, targetModel }) => {
    const userId = socket.user.userId;
    const room = targetModel === "Group" ? `group_${targetId}` : `chat_${targetId}`;
    
    // Broadcast to everyone in the room EXCEPT the person typing
    socket.to(room).emit(EMITTERS.TYPING_START, { userId, targetId });
  });

  socket.on(EMITTERS.TYPING_STOP, ({ targetId, targetModel }) => {
    const userId = socket.user.userId;
    const room = targetModel === "Group" ? `group_${targetId}` : `chat_${targetId}`;
    
    socket.to(room).emit(EMITTERS.TYPING_STOP, { userId, targetId });
  });
};

module.exports = typingHandler;