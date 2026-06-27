// 🔥 Now using your perfectly generic tools instead of raw Redis
const { getCache, setCache, deleteCache, deleteCachePattern } = require("../cache/cacheHelpers");

// Brought in dependencies for domain-specific cache refreshing
const cacheKeys = require("../cache/cacheKeys");
const ProfileMapper = require("../mappers/profileMapper");
const { PROFILE_CACHE_TTL } = require("../constants/appConstants");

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
      PROFILE_CACHE_TTL // 🔥 Explicitly passing the profile TTL here
    );

    // Leverages your own CacheService.delete method for the public key
    if (user.username) {
      await CacheService.delete(cacheKeys.getPublicProfileKey(user.username));
    }
  }
};

module.exports = CacheService;