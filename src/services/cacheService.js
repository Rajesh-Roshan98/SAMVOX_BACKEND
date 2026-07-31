// 🔥 Now using your perfectly generic tools instead of raw Redis
const { getCache, setCache, deleteCache, deleteCachePattern, incrementWithExpiry } = require("../cache/cacheHelpers");
const { redisClient } = require("../cache/redisClient"); // 🔥 NEW: Imported for raw Redis increments
const logger = require("../config/loggerConfig"); // 🔥 NEW: Imported for error logging

// Brought in dependencies for domain-specific cache refreshing
const cacheKeys = require("../cache/cacheKeys");
const ProfileMapper = require("../mappers/profileMapper");
const { APP_CONSTANTS } = require("../constants");

// ==========================================
// 🔥 MASTER RATE LIMITER (Fixes Teacher's Issue 2 & 3)
// DRY Principle: Extracted the duplicated try/catch, redis check, and atomic increment
// into a single private function.
// ==========================================
const checkRateLimit = async (key, limit, ttl, errorName) => {
  try {
    // Fail open if Redis is down so we don't break the chat
    if (!redisClient || !redisClient.isReady) return true; 

    // 🔥 Uses the atomic transaction helper from cacheHelpers (Fixes Issue 1 & 3)
    const currentRequests = await incrementWithExpiry(key, ttl);
    
    return currentRequests <= limit; 
  } catch (error) {
    logger.error(`❌ CacheService ${errorName} Error: ${error.message}`);
    return true; // Fail open to prevent dropping messages on a cache error
  }
};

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
  },

  // ==========================================
  // 🔥 NEW: Chat Module Cache Helpers
  // ==========================================

  invalidateUserChatListCache: async (userId) => {
    const key = typeof cacheKeys.CHAT_LIST === 'function'
      ? cacheKeys.CHAT_LIST(userId)
      : `chat:list:${userId}`;
      
    logger.info(`🧹 Invalidating chat list cache for user: ${userId}`);
    await CacheService.delete(key);
  },

  invalidateChatDetailCache: async (chatId) => {
    const key = typeof cacheKeys.CHAT_DETAIL === 'function'
      ? cacheKeys.CHAT_DETAIL(chatId)
      : `chat:detail:${chatId}`;
      
    logger.info(`🧹 Invalidating chat detail cache for chat: ${chatId}`);
    await CacheService.delete(key);
  },

  // ==========================================
  // 🔥 NEW: Group Module Cache Helpers
  // ==========================================

  invalidateGroupDetailsCache: async (groupId) => {
    const key = typeof cacheKeys.getGroupDetailsKey === 'function' 
      ? cacheKeys.getGroupDetailsKey(groupId) 
      : `group:${groupId}:details`;
      
    logger.info(`🧹 Invalidating GROUP DETAILS cache for group: ${groupId}`);
    await CacheService.delete(key);
  },

  invalidateGroupMembersCache: async (groupId) => {
    const pattern = typeof cacheKeys.getGroupMembersPattern === 'function'
      ? cacheKeys.getGroupMembersPattern(groupId)
      : `group:${groupId}:members*`;
      
    logger.info(`🧹 Invalidating GROUP MEMBER LIST cache for group: ${groupId}`);
    await CacheService.deletePattern(pattern);
  },

  invalidateUserGroupsCache: async (userId) => {
    const key = typeof cacheKeys.getUserGroupsKey === 'function'
      ? cacheKeys.getUserGroupsKey(userId)
      : `user:${userId}:groups`;
      
    logger.info(`🧹 Invalidating user groups list cache for user: ${userId}`);
    await CacheService.delete(key);
  },

  // ==========================================
  // 🔥 SOCKET RATE LIMITING (TCP/WS LAYER)
  // ==========================================
  
  checkSocketConnectionLimit: async (userId) => {
    const rateLimitKey = typeof cacheKeys.SOCKET_CONNECTION_LIMIT === 'function'
      ? cacheKeys.SOCKET_CONNECTION_LIMIT(userId)
      : `ratelimit:socket_conn:${userId}`;
      
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.CONNECTION_LIMIT, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TTL_SECONDS, 
      "Connection Socket Rate Limit"
    );
  },

  checkSocketMessageLimit: async (userId) => {
    const rateLimitKey = `ratelimit:socket_msg:${userId}`;
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.MESSAGE_SEND_LIMIT, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TTL_SECONDS, 
      "Message Socket Rate Limit"
    );
  },

  checkSocketSeenLimit: async (userId) => {
    const rateLimitKey = typeof cacheKeys.SOCKET_SEEN_LIMIT === 'function'
      ? cacheKeys.SOCKET_SEEN_LIMIT(userId)
      : `ratelimit:socket_seen:${userId}`;
      
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.SEEN_LIMIT, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TTL_SECONDS, 
      "Seen Socket Rate Limit"
    );
  },

  checkSocketTypingLimit: async (userId) => {
    const rateLimitKey = `ratelimit:socket_typing:${userId}`;
    // Uses the shorter TYPING_TTL_SECONDS
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TYPING_LIMIT, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TYPING_TTL_SECONDS, 
      "Typing Socket Rate Limit"
    );
  },

  checkSocketReactionLimit: async (userId) => {
    const rateLimitKey = `ratelimit:socket_reaction:${userId}`;
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.REACTION_LIMIT, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TTL_SECONDS, 
      "Reaction Socket Rate Limit"
    );
  },

  checkSocketGroupLimit: async (userId) => {
    const rateLimitKey = typeof cacheKeys.SOCKET_GROUP_LIMIT === 'function'
      ? cacheKeys.SOCKET_GROUP_LIMIT(userId)
      : `ratelimit:socket_group:${userId}`;
      
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.GROUP_LIMIT, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TTL_SECONDS, 
      "Group Socket Rate Limit"
    );
  },

  // ==========================================
  // EXISTING DEBOUNCE / DEDUPLICATION LOCKS
  // ==========================================

  setSeenDebounceLock: async (userId, targetId) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; // Fail open
      const debounceKey = `seen_lock:${userId}:${targetId}`;
      const acquireLock = await redisClient.set(debounceKey, "LOCKED", {
        NX: true,
        EX: APP_CONSTANTS.SOCKET_RATE_LIMITS.SEEN_DEBOUNCE_SECONDS // 🔥 Uses constant
      });
      return acquireLock !== null;
    } catch (error) {
      logger.error(`❌ CacheService Seen Lock Error: ${error.message}`);
      return true; // Fail open
    }
  },

  setTypingThrottleLock: async (userId, targetId) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; // Fail open
      const key = `typing:${userId}:${targetId}`;
      const acquired = await redisClient.set(key, "1", {
        NX: true,
        EX: APP_CONSTANTS.SOCKET_RATE_LIMITS.TYPING_THROTTLE_SECONDS // 🔥 Uses constant
      });
      return acquired !== null;
    } catch (error) {
      logger.error(`❌ CacheService Typing Throttle Error: ${error.message}`);
      return true; // Fail open
    }
  }
};

module.exports = CacheService;