/**
 * DTO for 1-on-1 direct messages.
 */
const ChatDTO = {
  toCreateChat: (body, currentUserId) => ({
    // Ensures a 1-on-1 chat only ever has the current user and the target user
    participants: [currentUserId, body.participantId],
  }),
};

module.exports = ChatDTO;