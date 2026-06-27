const UserMapper = require("./userMapper");

const MessageMapper = {
  toMessageResponse: (message) => {
    if (!message) return null;

    // Check if the sender is populated or just an ID
    const isSenderPopulated = message.sender && message.sender._id;

    return {
      id: message._id.toString(),
      targetId: message.targetId.toString(),
      targetModel: message.targetModel, // "Chat" or "Group"
      
      senderId: isSenderPopulated ? message.sender._id.toString() : message.sender.toString(),
      sender: isSenderPopulated ? UserMapper.toUserResponse(message.sender) : undefined,
      
      type: message.type,
      content: message.content,
      mediaUrl: message.mediaUrl || null,
      isEdited: message.isEdited,
      createdAt: message.createdAt,
    };
  },

  // Used to show the preview snippet in the inbox sidebar
  toPreviewResponse: (message) => {
    if (!message) return null;
    return {
      id: message._id.toString(),
      content: message.type === "text" ? message.content : `Sent a ${message.type}`,
      createdAt: message.createdAt,
      senderId: message.sender.toString(),
    };
  },
};

module.exports = MessageMapper;