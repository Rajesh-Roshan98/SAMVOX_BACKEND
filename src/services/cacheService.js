// 🔥 Now using your perfectly generic tools instead of raw Redis
const { getCache, setCache, deleteCache, deleteCachePattern } = require("../cache/cacheHelpers");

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
    
    console.log(`🧹 Invalidating message cache for chat: ${targetId}`);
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
  }
};

module.exports = CacheService;