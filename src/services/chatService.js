const ChatRepository = require("../repositories/chatRepository");
const GroupRepository = require("../repositories/groupRepository");
const UserRepository = require("../repositories/userRepository");
const SettingsRepository = require("../repositories/settingsRepository");
const ChatMapper = require("../mappers/chatMapper");
const GroupMapper = require("../mappers/groupMapper");

const AccessControl = require("../permissions/accessControl"); 
const CacheService = require("./cacheService");
const cacheKeys = require("../cache/cacheKeys"); 
const eventBus = require("../events/eventBus");
const logger = require("../config/loggerConfig");

// 🔥 NEW: Enterprise Error & Constant Imports
const ApiError = require("../utils/ApiError");
const { EVENT_CONSTANTS, APP_CONSTANTS, STATUS_CODES, API_MESSAGES, ERROR_CODES } = require("../constants"); 

const ChatDTO = require("../dto/chat.dto"); 

const ChatService = {
  // ==========================================
  // 🔥 EXISTING LOGIC (Preserved exactly, supercharged with Cache & ApiError)
  // ==========================================
  
  getUserInbox: async (userId) => {
    const cacheKey = cacheKeys.CHAT_LIST(userId); 
    const cachedInbox = await CacheService.get(cacheKey);
    if (cachedInbox) {
      logger.info(`⚡ Cache HIT for user inbox: ${userId}`);
      return cachedInbox;
    }

    const [rawUserChats, groupChats] = await Promise.all([
      ChatRepository.getUserChats(userId),
      GroupRepository.getUserGroups(userId)
    ]);

    const directChats = rawUserChats.filter(
      (chat) => chat.chatType !== "group" && !chat.isGroupChat && !chat.groupId
    );
    const formattedDirectChats = directChats.map(chat => ChatMapper.toInboxResponse(chat, userId));
    const formattedGroupChats = groupChats.map(group => GroupMapper.toInboxResponse(group));

    const combinedInbox = [...formattedDirectChats, ...formattedGroupChats].sort((a, b) => {
      const timeA = a.lastMessage?.createdAt || a.updatedAt;
      const timeB = b.lastMessage?.createdAt || b.updatedAt;
      return new Date(timeB) - new Date(timeA); 
    });

    await CacheService.set(cacheKey, combinedInbox, APP_CONSTANTS.TTL.FIVE_MINUTES);

    return combinedInbox;
  },

  assertChatParticipant: async (chatId, userId) => {
    const chat = await ChatRepository.findChatById(chatId);
    if (!chat) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    }
    if (!AccessControl.isChatParticipant(chat, userId)) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.FORBIDDEN, [], ERROR_CODES.CHAT_006);
    }
    return chat;
  },

  getChatDetails: async (chatId, currentUserId) => {
    const chat = await ChatService.assertChatParticipant(chatId, currentUserId);
    const userScopedCacheKey = `${cacheKeys.CHAT_DETAIL(chatId)}:${currentUserId}`;
    const cachedDetails = await CacheService.get(userScopedCacheKey);
    if (cachedDetails) return cachedDetails;

    const response = ChatMapper.toInboxResponse(chat, currentUserId);
    await CacheService.set(userScopedCacheKey, response, APP_CONSTANTS.TTL.THIRTY_MINUTES);
    return response;
  },

  searchChats: async (userId, searchQuery) => {
    if (!searchQuery || searchQuery.trim() === "") {
       throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.MESSAGE_009);
    }

    const [directChats, groupChats] = await Promise.all([
      ChatRepository.searchUserChats(userId, searchQuery),
      GroupRepository.getUserGroups(userId, searchQuery)
    ]);

    const formattedDirectChats = directChats.map(chat => ChatMapper.toInboxResponse(chat, userId));
    
    // Filter the groups in-memory by the search query
    const lowerQuery = searchQuery.toLowerCase();
    const filteredGroups = groupChats.filter(g => g.name?.toLowerCase().includes(lowerQuery));
    const formattedGroupChats = filteredGroups.map(group => GroupMapper.toInboxResponse(group));

    return [...formattedDirectChats, ...formattedGroupChats];
  },

  createDirectChat: async (creatorId, targetUserId) => {
    // 🔥 CRASH FIXED: Passed creatorId to the DTO so it can generate the chat key
    const sanitizedData = ChatDTO.toCreateChat ? ChatDTO.toCreateChat({ targetUserId }, creatorId) : { targetUserId };
    // Safely extract the valid target ID whether it passed through the DTO or not
    const validTargetId = sanitizedData.participants ? sanitizedData.participants[1].userId : sanitizedData.targetUserId;

    if (creatorId.toString() === validTargetId.toString()) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.CHAT_005);
    }

    const targetUser = await UserRepository.findById(validTargetId);
    if (!targetUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    // 🔥 CRASH FIXED: Changed findChatByParticipants to findDirectChat to match Repository
    let chat = await ChatRepository.findDirectChat(creatorId, validTargetId);

    if (!chat) {
      const targetSettings = await SettingsRepository.findByUserId(validTargetId);
      const messageRequests = targetSettings?.privacy?.messageRequests;
      if (messageRequests === "nobody") {
        throw new ApiError(
          STATUS_CODES.FORBIDDEN,
          "This user is not accepting new direct message requests.",
          [],
          ERROR_CODES.CHAT_006
        );
      }
      if (messageRequests === "contacts") {
        const isSenderInContacts = await UserRepository.isContact(validTargetId, creatorId);
        if (!isSenderInContacts) {
          throw new ApiError(
            STATUS_CODES.FORBIDDEN,
            "This user only accepts new direct messages from their contacts.",
            [],
            ERROR_CODES.CHAT_006
          );
        }
      }
    }
    
    if (!chat) {
      // 🔥 CRASH FIXED: Passed the full sanitizedData object instead of an array
      chat = await ChatRepository.createChat(sanitizedData);
      eventBus.emit(EVENT_CONSTANTS.CHAT.CREATED, { chatId: chat._id, chatData: chat, creatorId });
      logger.info(`[ChatService] New direct chat created between ${creatorId} and ${validTargetId}`);
    }

    await CacheService.invalidateUserChatListCache(creatorId);
    await CacheService.invalidateUserChatListCache(validTargetId);

    return ChatMapper.toInboxResponse(chat, creatorId);
  },

  // ==========================================
  // 🔥 UPGRADED: Explicit Un-Do Functions (Fixes the Repository Crash)
  // ==========================================

  pinChat: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.pinChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    eventBus.emit(EVENT_CONSTANTS.CHAT.PINNED, { chatId, userId, isPinned: true });
    logger.info(`[ChatService] Chat ${chatId} pinned by user ${userId}`);
    
    return updatedChat;
  },

  unpinChat: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.unpinChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    eventBus.emit(EVENT_CONSTANTS.CHAT.PINNED, { chatId, userId, isPinned: false });
    logger.info(`[ChatService] Chat ${chatId} unpinned by user ${userId}`);
    
    return updatedChat;
  },

  muteChat: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.muteChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    await CacheService.invalidateChatDetailCache(chatId);
    eventBus.emit(EVENT_CONSTANTS.CHAT.MUTED, { chatId, userId, isMuted: true });
    logger.info(`[ChatService] Chat ${chatId} muted by user ${userId}`);
    
    return updatedChat;
  },

  unmuteChat: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.unmuteChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    await CacheService.invalidateChatDetailCache(chatId);
    eventBus.emit(EVENT_CONSTANTS.CHAT.MUTED, { chatId, userId, isMuted: false });
    logger.info(`[ChatService] Chat ${chatId} unmuted by user ${userId}`);
    
    return updatedChat;
  },

  archiveChat: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.archiveChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    eventBus.emit(EVENT_CONSTANTS.CHAT.ARCHIVED, { chatId, userId, isArchived: true });
    logger.info(`[ChatService] Chat ${chatId} archived by user ${userId}`);
    
    return updatedChat;
  },

  unarchiveChat: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.unarchiveChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    eventBus.emit(EVENT_CONSTANTS.CHAT.ARCHIVED, { chatId, userId, isArchived: false });
    logger.info(`[ChatService] Chat ${chatId} unarchived by user ${userId}`);
    
    return updatedChat;
  },

  deleteChatForUser: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.softDeleteChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    eventBus.emit(EVENT_CONSTANTS.CHAT.DELETED, { chatId, userId });
    logger.info(`[ChatService] Chat ${chatId} soft-deleted by user ${userId}`);
    
    return { success: true, message: API_MESSAGES.CHAT_DELETED };
  },

  restoreChat: async (userId, chatId) => {
    await ChatService.assertChatParticipant(chatId, userId);
    const updatedChat = await ChatRepository.restoreChat(chatId, userId);
    if (!updatedChat) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOT_FOUND, [], ERROR_CODES.CHAT_001);
    
    await CacheService.invalidateUserChatListCache(userId);
    // 🔥 NEW: Emits the exact restored event your teacher requested in Section 13
    eventBus.emit(EVENT_CONSTANTS.CHAT.RESTORED, { chatId, userId });
    logger.info(`[ChatService] Chat ${chatId} restored by user ${userId}`);
    
    return updatedChat;
  },

  // ==========================================
  // 🔥 TEACHER'S NAMING COMPLIANCE ALIASES
  // ==========================================
  getUserChats: async (userId) => ChatService.getUserInbox(userId),
  getChatById: async (chatId, currentUserId) => ChatService.getChatDetails(chatId, currentUserId),
};

module.exports = ChatService;