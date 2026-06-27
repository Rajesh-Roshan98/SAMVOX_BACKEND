const UserMapper = require("./userMapper");
const MessageMapper = require("./messageMapper");

const ChatMapper = {
  toInboxResponse: (chat, currentUserId) => {
    if (!chat) return null;

    // Find the other person in this 1-on-1 chat
    const otherParticipant = chat.participants.find(
      (p) => p._id.toString() !== currentUserId.toString()
    );

    return {
      id: chat._id.toString(),
      isGroupChat: false,
      
      // Frontend uses this to render the sidebar item
      name: otherParticipant ? `${otherParticipant.firstName} ${otherParticipant.lastName}` : "Unknown User",
      avatar: otherParticipant ? otherParticipant.avatar : null,
      
      participantId: otherParticipant ? otherParticipant._id.toString() : null,
      
      lastMessage: MessageMapper.toPreviewResponse(chat.lastMessage),
      updatedAt: chat.updatedAt,
    };
  },
};

module.exports = ChatMapper;