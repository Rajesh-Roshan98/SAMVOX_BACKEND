// 🔥 Now using your perfectly generic tools instead of raw Redis
const { getCache, setCache, deleteCache, deleteCachePattern } = require("../cache/cacheHelpers");
const { redisClient } = require("../cache/redisClient"); // 🔥 NEW: Imported for raw Redis increments
const logger = require("../config/loggerConfig"); // 🔥 NEW: Imported for error logging

// Brought in dependencies for domain-specific cache refreshing
const cacheKeys = require("../cache/cacheKeys");
const ProfileMapper = require("../mappers/profileMapper");
const { APP_CONSTANTS } = require("../constants");

const CacheService = {
  // ==========================================
  // Core Cache Methods (Delegated to Helpers)
  // ==========================================
  
  // 🔥 Simplified Returns: Helpers already handle try/catch and parsing!
  get: async (key) => getCache(key),

  // 🔥 Removed dangerous default. Caller MUST define the TTL explicitly.
  set: async (key, value, ttl) => setCache(key, value, ttl),

  delete: async (key) => deleteCache(key),

  // 🔥 Renamed from 'invalidate' for naming consistency
  deletePattern: async (keyPattern) => deleteCachePattern(keyPattern),

  // ==========================================
  // Domain-Specific Cache Helpers
  // ==========================================
  
  refreshProfileCache: async (user) => {
    // Leverages your own CacheService.set method
    await CacheService.set(
      cacheKeys.getPrivateProfileKey(user._id),
      ProfileMapper.toPrivateProfile(user), 
      APP_CONSTANTS.PROFILE_CACHE_TTL // 🔥 Explicitly passing the profile TTL here
    );

    // Leverages your own CacheService.delete method for the public key
    if (user.username) {
      await CacheService.delete(cacheKeys.getPublicProfileKey(user.username));
    }
  },

  // ==========================================
  // 🔥 Message Module Cache Helpers (Current)
  // ==========================================
  
  invalidateChatCache: async (targetId) => {
    // When a message is sent, edited, or deleted, we must clear the paginated cache for this specific chat
    // so the frontend doesn't accidentally load old, stale messages.
    // 🔥 UPDATED: Now calling from cacheKeys instead of a hardcoded string
    const pattern = cacheKeys.getChatPatternKey(targetId);
    
    // 🔥 FIXED: Converted from console.log to logger.info
    logger.info(`🧹 Invalidating message cache for chat: ${targetId}`);
    await CacheService.deletePattern(pattern);
  },

  // ==========================================
  // 🔥 PHASE 3 OPTIMIZATION: O(1) Cache Pattern
  // Added for future-proofing! Simulates a Redis Hash so you can delete 
  // thousands of cached pages instantly without using the expensive SCAN operation.
  // ==========================================
  
  getChatMessageCache: async (targetId, page, limit) => {
    const baseKey = `chat:${targetId}:messages`;
    const chatCache = await getCache(baseKey);
    // Retrieves the specific page from the master JSON object
    return chatCache ? chatCache[`${page}-${limit}`] : null;
  },

  setChatMessageCache: async (targetId, page, limit, messages) => {
    const baseKey = `chat:${targetId}:messages`;
    // Fetch the existing master object, or start a new one
    let chatCache = (await getCache(baseKey)) || {};
    // Save this specific page into the master object
    chatCache[`${page}-${limit}`] = messages;
    
    await setCache(baseKey, chatCache, APP_CONSTANTS.MESSAGE_CACHE_TTL);
  },

  clearChatCacheO1: async (targetId) => {
    // 🔥 Instant O(1) deletion! Kills the base key, instantly wiping out all pages at once.
    const baseKey = `chat:${targetId}:messages`;
    await deleteCache(baseKey);
  }, // 🔥 ADDED MISSING COMMA HERE

  // ==========================================
  // 🔥 NEW: Chat Module Cache Helpers
  // ==========================================

  /**
   * 1. CHAT LIST CACHE
   * Invalidates the user's sidebar list of chats.
   * Call this when a chat is created, pinned, archived, or deleted.
   */
  invalidateUserChatListCache: async (userId) => {
    const key = typeof cacheKeys.CHAT_LIST === 'function'
      ? cacheKeys.CHAT_LIST(userId)
      : `chat:list:${userId}`;
      
    // 🔥 FIXED: Converted from console.log to logger.info
    logger.info(`🧹 Invalidating chat list cache for user: ${userId}`);
    await CacheService.delete(key);
  },

  /**
   * 2. CHAT DETAIL CACHE
   * Invalidates specific chat metadata (like mute settings).
   * Call this when chat-level settings are updated.
   */
  invalidateChatDetailCache: async (chatId) => {
    const key = typeof cacheKeys.CHAT_DETAIL === 'function'
      ? cacheKeys.CHAT_DETAIL(chatId)
      : `chat:detail:${chatId}`;
      
    // 🔥 FIXED: Converted from console.log to logger.info
    logger.info(`🧹 Invalidating chat detail cache for chat: ${chatId}`);
    await CacheService.delete(key);
  },

  // ==========================================
  // 🔥 NEW: Group Module Cache Helpers
  // ==========================================

  /**
   * 1. GROUP DETAILS CACHE
   * Invalidates ONLY the core metadata (name, description, avatar, rules).
   * Call this when a group is updated.
   */
  invalidateGroupDetailsCache: async (groupId) => {
    const key = typeof cacheKeys.getGroupDetailsKey === 'function' 
      ? cacheKeys.getGroupDetailsKey(groupId) 
      : `group:${groupId}:details`;
      
    // 🔥 FIXED: Converted from console.log to logger.info
    logger.info(`🧹 Invalidating GROUP DETAILS cache for group: ${groupId}`);
    await CacheService.delete(key);
  },

  /**
   * 2. GROUP MEMBER LIST CACHE
   * Invalidates ONLY the member array/list. 
   * Call this when someone is added, kicked, promoted, or leaves.
   */
  invalidateGroupMembersCache: async (groupId) => {
    // Using deletePattern in case the frontend paginates the member list (e.g., page 1, page 2)
    const pattern = typeof cacheKeys.getGroupMembersPattern === 'function'
      ? cacheKeys.getGroupMembersPattern(groupId)
      : `group:${groupId}:members*`;
      
    // 🔥 FIXED: Converted from console.log to logger.info
    logger.info(`🧹 Invalidating GROUP MEMBER LIST cache for group: ${groupId}`);
    await CacheService.deletePattern(pattern);
  },

  /**
   * 3. USER'S GROUP LIST CACHE
   * Invalidates the specific user's sidebar list of joined groups.
   */
  invalidateUserGroupsCache: async (userId) => {
    const key = typeof cacheKeys.getUserGroupsKey === 'function'
      ? cacheKeys.getUserGroupsKey(userId)
      : `user:${userId}:groups`;
      
    // 🔥 FIXED: Converted from console.log to logger.info
    logger.info(`🧹 Invalidating user groups list cache for user: ${userId}`);
    await CacheService.delete(key);
  },

  // ==========================================
  // 🔥 SOCKET RATE LIMITING (TCP/WS LAYER)
  // ==========================================
  /**
   * Checks if a user has exceeded their socket message limit.
   * Keeps the socket handler clean by abstracting Redis logic.
   * @param {string} userId - The user's ID
   * @returns {Promise<boolean>} - True if allowed, false if blocked
   */
  checkSocketMessageLimit: async (userId) => {
    try {
      // Fail open if Redis is down so we don't break the chat
      if (!redisClient || !redisClient.isReady) return true; 

      const rateLimitKey = `chat_rate_limit:socket_msg:${userId}`;
      
      // Increment the counter. If the key doesn't exist, it creates it and sets it to 1.
      const currentRequests = await redisClient.incr(rateLimitKey);
      
      // If this is their first message in this window, set the expiry to 60 seconds
      if (currentRequests === 1) {
        await redisClient.expire(rateLimitKey, 60);
      }

      // Max 60 messages per minute
      return currentRequests <= 60; 
    } catch (error) {
      logger.error(`❌ CacheService Socket Rate Limit Error: ${error.message}`);
      return true; // Fail open to prevent dropping messages on a cache error
    }
  },

  // 🔥 NEW: Specifically protects Group Socket Routes
  checkSocketGroupLimit: async (userId) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; 
      const rateLimitKey = `chat_rate_limit:socket_group:${userId}`;
      const currentRequests = await redisClient.incr(rateLimitKey);
      
      if (currentRequests === 1) {
        await redisClient.expire(rateLimitKey, 60); // 1 minute window
      }
      // Max 20 group actions (leave, request join, update) per minute via sockets
      return currentRequests <= 20; 
    } catch (error) {
      logger.error(`❌ CacheService Group Socket Rate Limit Error: ${error.message}`);
      return true; // Fail open
    }
  },

  // 🔥 NEW: Protects the SEEN handler from DB Spam (Generous limit for scrolling)
  checkSocketSeenLimit: async (userId) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; 
      const rateLimitKey = `chat_rate_limit:socket_seen:${userId}`;
      const currentRequests = await redisClient.incr(rateLimitKey);
      
      if (currentRequests === 1) {
        await redisClient.expire(rateLimitKey, 60); // 1 minute window
      }
      // Max 300 seen events per minute (allows fast scrolling, blocks infinite loops)
      return currentRequests <= 300; 
    } catch (error) {
      logger.error(`❌ CacheService Seen Socket Rate Limit Error: ${error.message}`);
      return true; // Fail open
    }
  },

  // 🔥 NEW: Protects DB from rapid connect/disconnect toggling scripts
  checkSocketConnectionLimit: async (userId) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; 
      const rateLimitKey = `chat_rate_limit:socket_conn:${userId}`;
      const currentRequests = await redisClient.incr(rateLimitKey);
      
      if (currentRequests === 1) {
        await redisClient.expire(rateLimitKey, 60);
      }
      // Max 30 connects/disconnects per minute
      return currentRequests <= 30; 
    } catch (error) {
      logger.error(`❌ CacheService Connection Socket Rate Limit Error: ${error.message}`);
      return true; 
    }
  }
};

module.exports = CacheService;