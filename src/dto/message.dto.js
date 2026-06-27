/**
 * DTO for handling dynamic messages (Chat OR Group).
 */
const MessageDTO = {
  toSendMessage: (body, currentUserId) => ({
    sender: currentUserId,
    
    // Dynamic Reference routing
    targetId: body.targetId,
    targetModel: body.targetModel, // Must strictly be "Chat" or "Group"
    
    type: body.type || "text",
    content: body.content,
    mediaUrl: body.mediaUrl,
  }),

  toEditMessage: (body) => ({
    content: body.content,
    isEdited: true,
  }),
};

module.exports = MessageDTO;