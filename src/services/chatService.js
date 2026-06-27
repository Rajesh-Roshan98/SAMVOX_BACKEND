const ChatRepository = require("../repositories/chatRepository");
const GroupRepository = require("../repositories/groupRepository");
const ChatMapper = require("../mappers/chatMapper");
const GroupMapper = require("../mappers/groupMapper");

const ChatService = {
  getUserInbox: async (userId) => {
    // 1. Fetch both 1-on-1 chats and Groups concurrently (Much faster than waiting for one, then the other)
    const [directChats, groupChats] = await Promise.all([
      ChatRepository.getUserChats(userId),
      GroupRepository.getUserGroups(userId)
    ]);

    // 2. Map them into a standardized format using the Mappers we built
    const formattedDirectChats = directChats.map(chat => ChatMapper.toInboxResponse(chat, userId));
    const formattedGroupChats = groupChats.map(group => GroupMapper.toInboxResponse(group));

    // 3. Combine and sort them by the most recent message or update time
    const combinedInbox = [...formattedDirectChats, ...formattedGroupChats].sort((a, b) => {
      const timeA = a.lastMessage?.createdAt || a.updatedAt;
      const timeB = b.lastMessage?.createdAt || b.updatedAt;
      return new Date(timeB) - new Date(timeA); // Newest first
    });

    return combinedInbox;
  },

  getChatDetails: async (chatId, currentUserId) => {
    // Used when a user clicks a 1-on-1 chat to load the header details
    const chat = await ChatRepository.findChatByParticipants(currentUserId, chatId);
    if (!chat) throw { statusCode: 404, message: "Chat not found" };
    
    return ChatMapper.toInboxResponse(chat, currentUserId);
  }
};

module.exports = ChatService;