// 🔥 Now using your perfectly generic tools instead of raw Redis
const { getCache, setCache, deleteCache, deleteCachePattern, incrementWithExpiry } = require("../cache/cacheHelpers");
const { redisClient } = require("../cache/redisClient"); // 🔥 NEW: Imported for raw Redis increments
const logger = require("../config/loggerConfig"); // 🔥 NEW: Imported for error logging

// Brought in dependencies for domain-specific cache refreshing
const cacheKeys = require("../cache/cacheKeys");
const { APP_CONSTANTS } = require("../constants");

// In-memory fallback for short-lived single-use step-up tokens & upload ownership when Redis is disabled/unavailable
const stepUpTokenFallbackStore = new Map();
const uploadOwnerFallbackStore = new Map();

const purgeExpiredFallbackTokens = () => {
  const now = Date.now();
  for (const [entryKey, entry] of stepUpTokenFallbackStore.entries()) {
    if (!entry || now > entry.expiresAt) {
      stepUpTokenFallbackStore.delete(entryKey);
    }
  }
  for (const [entryKey, entry] of uploadOwnerFallbackStore.entries()) {
    if (!entry || now > entry.expiresAt) {
      uploadOwnerFallbackStore.delete(entryKey);
    }
  }
};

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
  
  // ==========================================
  // 🔥 NEW: Auth Security & Rate Limiting Helpers
  // ==========================================

  checkOtpCooldown: async (email) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; // Fail open
      const key = cacheKeys.OTP_COOLDOWN(email);
        
      const existing = await redisClient.get(key);
      return existing === null; // True means no cooldown exists, ready to send OTP
    } catch (error) {
      logger.error(`❌ CacheService OTP Cooldown Check Error: ${error.message}`);
      return true; // Fail open
    }
  },

  setOtpCooldown: async (email) => {
    try {
      if (!redisClient || !redisClient.isReady) return;
      const key = cacheKeys.OTP_COOLDOWN(email);
        
      await redisClient.set(key, "COOLDOWN", {
        NX: true,
        EX: APP_CONSTANTS.TTL.ONE_MINUTE // 60 seconds cooldown for resending OTPs
      });
    } catch (error) {
      logger.error(`❌ CacheService OTP Cooldown Set Error: ${error.message}`);
    }
  },

  checkLoginAttempts: async (identifier) => {
    const key = cacheKeys.LOGIN_ATTEMPTS(identifier);
    // Max attempts per 15 minutes from central constant
    return await checkRateLimit(
      key, 
      APP_CONSTANTS.AUTH.MAX_LOGIN_ATTEMPTS, 
      APP_CONSTANTS.TTL.FIFTEEN_MINUTES, 
      "Login Brute Force Limit"
    );
  },

  blacklistToken: async (tokenSignature, expiresAt) => {
    try {
      if (!redisClient || !redisClient.isReady) return;
      const key = cacheKeys.TOKEN_BLACKLIST(tokenSignature);
      
      // Calculate remaining TTL for the token in seconds
      const now = Math.floor(Date.now() / 1000);
      const remainingTtl = expiresAt - now;

      // Only store it if it hasn't already expired natively
      if (remainingTtl > 0) {
        await redisClient.set(key, "REVOKED", {
          EX: remainingTtl
        });
      }
    } catch (error) {
      logger.error(`❌ CacheService Token Blacklist Error: ${error.message}`);
    }
  },

  isTokenBlacklisted: async (tokenSignature) => {
    try {
      if (!redisClient || !redisClient.isReady) return false; // Fail open (allow if redis is down)
      const key = cacheKeys.TOKEN_BLACKLIST(tokenSignature);
      
      const isBlacklisted = await redisClient.get(key);
      return isBlacklisted !== null;
    } catch (error) {
      logger.error(`❌ CacheService Token Blacklist Check Error: ${error.message}`);
      return false; 
    }
  },

  setStepUpVerificationToken: async (userId, token, ttlSeconds = APP_CONSTANTS.TTL.FIVE_MINUTES) => {
    try {
      if (!userId || !token) return;
      const key = cacheKeys.STEP_UP_VERIFICATION(userId, token);

      if (!redisClient || !redisClient.isReady) {
        purgeExpiredFallbackTokens();
        stepUpTokenFallbackStore.set(key, {
          expiresAt: Date.now() + ttlSeconds * 1000,
        });
        return;
      }

      await redisClient.set(key, "1", { EX: ttlSeconds });
    } catch (error) {
      logger.error(`❌ CacheService Step-Up Token Set Error: ${error.message}`);
    }
  },

  consumeStepUpVerificationToken: async (userId, token) => {
    try {
      if (!userId || !token) return false;
      const key = cacheKeys.STEP_UP_VERIFICATION(userId, token);

      if (!redisClient || !redisClient.isReady) {
        purgeExpiredFallbackTokens();
        const entry = stepUpTokenFallbackStore.get(key);
        if (!entry) return false;
        stepUpTokenFallbackStore.delete(key); // Single-use enforcement
        return Date.now() <= entry.expiresAt;
      }

      const deleted = await redisClient.del(key);
      return deleted === 1;
    } catch (error) {
      logger.error(`❌ CacheService Step-Up Token Consume Error: ${error.message}`);
      return false;
    }
  },

  setMfaChallenge: async (mfaToken, payload, ttlSeconds = APP_CONSTANTS.TTL.FIVE_MINUTES) => {
    const key = cacheKeys.MFA_SESSION(mfaToken);
    await setCache(key, payload, ttlSeconds);
  },

  getMfaChallenge: async (mfaToken) => {
    if (!mfaToken) return null;
    const key = cacheKeys.MFA_SESSION(mfaToken);
    return await getCache(key);
  },

  deleteMfaChallenge: async (mfaToken) => {
    if (!mfaToken) return;
    const key = cacheKeys.MFA_SESSION(mfaToken);
    await deleteCache(key);
  },

  refreshProfileCache: async (userId, formattedProfile, oldUsername = null) => {
    if (!userId || !formattedProfile) return;

    const cleanUserId = userId.toString();

    // 1. Cache the newly formatted private profile
    await CacheService.set(
      cacheKeys.getPrivateProfileKey(cleanUserId),
      formattedProfile, 
      APP_CONSTANTS.TTL.ONE_HOUR
    );

    // 2. Clear both old and current public profile caches if username is present or changed
    const usernamesToClear = new Set(
      [oldUsername, formattedProfile.username]
        .filter((u) => typeof u === "string" && u.trim() !== "")
        .map((u) => u.trim().toLowerCase())
    );

    await Promise.all(
      Array.from(usernamesToClear).map((uname) =>
        CacheService.delete(cacheKeys.getPublicProfileKey(uname))
      )
    );
  },

  // ==========================================
  // 🔥 NEW: User Module Cache Helpers
  // ==========================================
  
  invalidateAllUserCaches: async (userId) => {
    // 🔥 UPGRADED: Uses explicit key array for instant O(1) deletion instead of wildcard scanning
    // Crucial for when a user updates their core profile data or gets banned.
    const keys = cacheKeys.getUserKeys(userId);
    logger.info(`🧹 Invalidating all caches for user: ${userId}`);
    
    // Safely delete all explicit keys in parallel
    await Promise.all(keys.map(key => CacheService.delete(key)));
  },

  invalidateUserPresenceCache: async (userId) => {
    const key = cacheKeys.USER_PRESENCE(userId);
    logger.info(`🧹 Invalidating presence cache for user: ${userId}`);
    await CacheService.delete(key);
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
  
  getChatCacheVersion: async (targetId) => {
    try {
      if (!redisClient || !redisClient.isReady) return "0";
      const ver = await redisClient.get(`chat:msg_ver:${targetId.toString()}`);
      return ver || "0";
    } catch {
      return "0";
    }
  },

  getChatMessageCache: async (targetId, page, limit) => {
    const baseKey = cacheKeys.CHAT_MESSAGES(targetId);
    const chatCache = await getCache(baseKey);
    return chatCache ? chatCache[`${page}-${limit}`] : null;
  },

  setChatMessageCache: async (targetId, page, limit, messages) => {
    const baseKey = cacheKeys.CHAT_MESSAGES(targetId);
    let chatCache = (await getCache(baseKey)) || {};
    chatCache[`${page}-${limit}`] = messages;
    
    await setCache(baseKey, chatCache, APP_CONSTANTS.TTL.THIRTY_MINUTES);
  },

  clearChatCacheO1: async (targetId) => {
    // Increment version counter so all user-scoped keys (${targetId}:v${ver}:u:${userId}) invalidate in O(1)
    const cleanId = targetId.toString();
    const baseKey = cacheKeys.CHAT_MESSAGES(cleanId);
    await deleteCache(baseKey);
    try {
      if (redisClient && redisClient.isReady) {
        const verKey = `chat:msg_ver:${cleanId}`;
        await redisClient.incr(verKey);
        await redisClient.expire(verKey, APP_CONSTANTS.TTL.THIRTY_MINUTES);
      }
    } catch (error) {
      logger.error(`❌ CacheService clearChatCacheO1 version bump error: ${error.message}`);
    }
  },

  registerUploadOwner: async (publicId, userId, ttlSeconds = 86400) => {
    if (!publicId || !userId) return;
    const key = `upload:owner:${publicId.trim()}`;
    const owner = userId.toString();
    try {
      if (!redisClient || !redisClient.isReady) {
        purgeExpiredFallbackTokens();
        uploadOwnerFallbackStore.set(key, { owner, expiresAt: Date.now() + ttlSeconds * 1000 });
        return;
      }
      await redisClient.set(key, owner, { EX: ttlSeconds });
    } catch (error) {
      logger.error(`❌ CacheService registerUploadOwner error: ${error.message}`);
    }
  },

  verifyUploadOwner: async (publicId, userId) => {
    if (!publicId || !userId) return false;
    const key = `upload:owner:${publicId.trim()}`;
    const expectedOwner = userId.toString();
    try {
      if (!redisClient || !redisClient.isReady) {
        const entry = uploadOwnerFallbackStore.get(key);
        if (!entry || Date.now() > entry.expiresAt) {
          uploadOwnerFallbackStore.delete(key);
          return false;
        }
        return entry.owner === expectedOwner;
      }
      const storedOwner = await redisClient.get(key);
      return storedOwner === expectedOwner;
    } catch (error) {
      logger.error(`❌ CacheService verifyUploadOwner error: ${error.message}`);
      return false;
    }
  },

  // ==========================================
  // 🔥 Chat Module Cache Helpers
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
  // 🔥 Group Module Cache Helpers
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

  getUserGroupsCache: async (userId) => {
    const key = typeof cacheKeys.getUserGroupsKey === 'function'
      ? cacheKeys.getUserGroupsKey(userId)
      : `user:${userId}:groups`;
    return await CacheService.get(key);
  },

  setUserGroupsCache: async (userId, groups) => {
    const key = typeof cacheKeys.getUserGroupsKey === 'function'
      ? cacheKeys.getUserGroupsKey(userId)
      : `user:${userId}:groups`;
    // Cache for 1 hour (3600 seconds)
    await CacheService.set(key, groups, APP_CONSTANTS.TTL.ONE_HOUR);
  },

  // ==========================================
  // 🔥 NEW: Settings Module Cache Helpers
  // ==========================================

  getUserSettingsCache: async (userId) => {
    const key = cacheKeys.USER_SETTINGS(userId);
    return await CacheService.get(key);
  },

  setUserSettingsCache: async (userId, settings) => {
    const key = cacheKeys.USER_SETTINGS(userId);
    await CacheService.set(key, settings, APP_CONSTANTS.TTL.ONE_HOUR);
  },

  getUserPrivacySettingsCache: async (userId) => {
    const key = typeof cacheKeys.USER_SETTINGS_PRIVACY === 'function'
      ? cacheKeys.USER_SETTINGS_PRIVACY(userId)
      : `user:settings:privacy:${userId}`;
    return await CacheService.get(key);
  },

  setUserPrivacySettingsCache: async (userId, privacyData) => {
    const key = typeof cacheKeys.USER_SETTINGS_PRIVACY === 'function'
      ? cacheKeys.USER_SETTINGS_PRIVACY(userId)
      : `user:settings:privacy:${userId}`;
    await CacheService.set(key, privacyData, APP_CONSTANTS.TTL.ONE_HOUR);
  },

  invalidateUserSettingsCache: async (userId) => {
    const key = cacheKeys.USER_SETTINGS(userId);
    const privacyKey = cacheKeys.USER_SETTINGS_PRIVACY(userId);
      
    logger.info(`🧹 Invalidating settings & privacy cache for user: ${userId}`);
    await Promise.all([
      CacheService.delete(key),
      CacheService.delete(privacyKey)
    ]);
  },

  // ==========================================
  // 🔥 NOTIFICATION MODULE CACHE HELPERS (Section 14 & Rule 8)
  // ==========================================

  getUnreadNotificationCountCache: async (userId, category = "all") => {
    const key = cacheKeys.NOTIFICATION_UNREAD_COUNT(userId, category);
    return await CacheService.get(key);
  },

  setUnreadNotificationCountCache: async (userId, count, category = "all") => {
    const key = cacheKeys.NOTIFICATION_UNREAD_COUNT(userId, category);
    await CacheService.set(key, count, APP_CONSTANTS.TTL.ONE_HOUR);
  },

  invalidateUnreadNotificationCountCache: async (userId) => {
    const pattern = `notification:unread_count:${userId}:*`;
    logger.info(`🧹 Invalidating unread notification count cache for user: ${userId}`);
    await CacheService.deletePattern(pattern);
  },

  getNotificationListCache: async (userId, page, limit, category = "all") => {
    const key = cacheKeys.NOTIFICATION_LIST(userId, page, limit, category);
    return await CacheService.get(key);
  },

  setNotificationListCache: async (userId, page, limit, category = "all", data) => {
    const key = cacheKeys.NOTIFICATION_LIST(userId, page, limit, category);
    await CacheService.set(key, data, APP_CONSTANTS.TTL.FIVE_MINUTES);
  },

  invalidateNotificationListCache: async (userId) => {
    const pattern = cacheKeys.NOTIFICATION_LIST_PATTERN(userId);
    logger.info(`🧹 Invalidating notification list cache for user: ${userId}`);
    await CacheService.deletePattern(pattern);
  },

  setNotificationDebounceLock: async (recipientId, groupKey, throttleSeconds = null) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; // Fail open
      const key = cacheKeys.NOTIFICATION_DEBOUNCE_LOCK(recipientId, groupKey);
      const ttl = throttleSeconds || APP_CONSTANTS.NOTIFICATION.DUPLICATE_THROTTLE_SECONDS || 60;
      
      const acquired = await redisClient.set(key, "LOCKED", {
        NX: true,
        EX: ttl
      });
      return acquired !== null; // True = lock acquired (create notification), False = throttled (aggregate)
    } catch (error) {
      logger.error(`❌ CacheService Notification Debounce Error: ${error.message}`);
      return true; // Fail open
    }
  },

  // ==========================================
  // 🔥 NOTIFICATION RATE LIMITERS (Section 15)
  // ==========================================

  checkNotificationActionLimit: async (userId) => {
    const rateLimitKey = cacheKeys.SOCKET_NOTIFICATION_LIMIT(userId);
    return await checkRateLimit(
      rateLimitKey,
      APP_CONSTANTS.SOCKET_RATE_LIMITS.NOTIFICATION_ACTION_LIMIT || 60,
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TTL_SECONDS || 60,
      "Notification Action Rate Limit"
    );
  },

  checkReadNotificationLimit: async (userId) => {
    const rateLimitKey = cacheKeys.READ_NOTIFICATION_LIMIT(userId);
    return await checkRateLimit(
      rateLimitKey,
      APP_CONSTANTS.NOTIFICATION.READ_RATE_LIMIT,
      APP_CONSTANTS.TTL.ONE_MINUTE,
      "Read Notification HTTP Rate Limit"
    );
  },

  checkDeleteNotificationLimit: async (userId) => {
    const rateLimitKey = cacheKeys.DELETE_NOTIFICATION_LIMIT(userId);
    return await checkRateLimit(
      rateLimitKey,
      APP_CONSTANTS.NOTIFICATION.DELETE_RATE_LIMIT,
      APP_CONSTANTS.TTL.ONE_MINUTE,
      "Delete Notification HTTP Rate Limit"
    );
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
    const rateLimitKey = typeof cacheKeys.SOCKET_MESSAGE_LIMIT === 'function'
      ? cacheKeys.SOCKET_MESSAGE_LIMIT(userId)
      : `ratelimit:socket_msg:${userId}`;
      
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
    const rateLimitKey = cacheKeys.SOCKET_TYPING_LIMIT(userId);
    // Uses the shorter TYPING_TTL_SECONDS
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TYPING_LIMIT, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.TYPING_TTL_SECONDS, 
      "Typing Socket Rate Limit"
    );
  },

  checkSocketReactionLimit: async (userId) => {
    const rateLimitKey = cacheKeys.SOCKET_REACTION_LIMIT(userId);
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
  // 🔥 NEW: SETTINGS RATE LIMITS & COOLDOWNS
  // ==========================================

  checkSettingsUpdateLimit: async (userId) => {
    const rateLimitKey = typeof cacheKeys.SETTINGS_UPDATE_LIMIT === 'function'
      ? cacheKeys.SETTINGS_UPDATE_LIMIT(userId)
      : `ratelimit:settings_update:${userId}`;
      
    // 🔥 Uses central TTL and rate limit constants
    return await checkRateLimit(
      rateLimitKey, 
      APP_CONSTANTS.SOCKET_RATE_LIMITS.SETTINGS_UPDATE_LIMIT, 
      APP_CONSTANTS.TTL.ONE_MINUTE || 60, 
      "Settings Update Rate Limit"
    );
  },

  checkDataExportCooldown: async (userId) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; // Fail open
      const key = typeof cacheKeys.DATA_EXPORT_COOLDOWN === 'function'
        ? cacheKeys.DATA_EXPORT_COOLDOWN(userId)
        : `settings:export_cooldown:${userId}`;
        
      const existing = await redisClient.get(key);
      return existing === null; // True means no cooldown exists, ready to export
    } catch (error) {
      logger.error(`❌ CacheService Data Export Cooldown Check Error: ${error.message}`);
      return true; // Fail open
    }
  },

  setDataExportCooldown: async (userId) => {
    try {
      if (!redisClient || !redisClient.isReady) return;
      const key = typeof cacheKeys.DATA_EXPORT_COOLDOWN === 'function'
        ? cacheKeys.DATA_EXPORT_COOLDOWN(userId)
        : `settings:export_cooldown:${userId}`;
        
      // 🔥 Uses APP_CONSTANTS instead of hardcoded 86400
      await redisClient.set(key, "COOLDOWN", {
        NX: true,
        EX: APP_CONSTANTS.TTL.ONE_DAY
      });
    } catch (error) {
      logger.error(`❌ CacheService Data Export Cooldown Set Error: ${error.message}`);
    }
  },

  // ==========================================
  // EXISTING DEBOUNCE / DEDUPLICATION LOCKS
  // ==========================================

  setSeenDebounceLock: async (userId, targetId) => {
    try {
      if (!redisClient || !redisClient.isReady) return true; // Fail open
      const debounceKey = cacheKeys.SEEN_DEBOUNCE_LOCK(userId, targetId);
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
      const key = cacheKeys.TYPING_THROTTLE_LOCK(userId, targetId);
      const acquired = await redisClient.set(key, "1", {
        NX: true,
        EX: APP_CONSTANTS.SOCKET_RATE_LIMITS.TYPING_THROTTLE_SECONDS // 🔥 Uses constant
      });
      return acquired !== null;
    } catch (error) {
      logger.error(`❌ CacheService Typing Throttle Error: ${error.message}`);
      return true; // Fail open
    }
  },

  // ==========================================
  // Contact Us Module Cache Helpers
  // ==========================================

  /**
   * Checks Redis for active email cooldown and duplicate payload hash.
   * Returns `null` when Redis is unavailable so the caller can fall back to MongoDB.
   */
  checkContactGuards: async (email, payloadHash) => {
    try {
      if (!redisClient || !redisClient.isReady) return null;

      const [cooldownHit, duplicateHit] = await Promise.all([
        redisClient.get(cacheKeys.CONTACT_COOLDOWN(email)),
        redisClient.get(cacheKeys.CONTACT_DUPLICATE_HASH(payloadHash)),
      ]);

      return {
        isDuplicate: duplicateHit !== null,
        isOnCooldown: cooldownHit !== null,
      };
    } catch (error) {
      logger.error(`❌ CacheService Contact Guard Check Error: ${error.message}`);
      return null;
    }
  },

  setContactGuards: async (email, payloadHash) => {
    try {
      if (!redisClient || !redisClient.isReady) return;

      await Promise.all([
        redisClient.set(cacheKeys.CONTACT_COOLDOWN(email), "1", {
          EX: APP_CONSTANTS.CONTACT.EMAIL_COOLDOWN_SECONDS,
        }),
        redisClient.set(cacheKeys.CONTACT_DUPLICATE_HASH(payloadHash), "1", {
          EX: APP_CONSTANTS.CONTACT.DUPLICATE_WINDOW_SECONDS,
        }),
      ]);
    } catch (error) {
      logger.error(`❌ CacheService Contact Guard Set Error: ${error.message}`);
    }
  },
};

module.exports = CacheService;