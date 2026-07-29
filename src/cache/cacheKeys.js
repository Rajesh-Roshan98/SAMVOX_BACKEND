/**
 * Centralized Redis Key Generators
 * Ensures consistency and prevents typos across the application.
 */

const cacheKeys = {
  // ==========================================
  // Auth, User & Profile Keys
  // ==========================================
  USER_PROFILE: (userId) => `user:profile:${userId}`,
  USER_SETTINGS: (userId) => `user:settings:${userId}`,
  USER_STATUS: (userId) => `user:status:${userId}`, 
  
  // 🔥 FIX: Added the missing keys that cacheService.js is looking for!
  getPrivateProfileKey: (userId) => `profile:private:${userId}`,
  getPublicProfileKey: (username) => `profile:public:${username}`,
  
  USER_SESSIONS: (userId) => `auth:sessions:${userId}`,
  REFRESH_TOKEN: (token) => `auth:refresh:${token}`,
  OTP_CODE: (email) => `auth:otp:${email}`,

  // ==========================================
  // Chat & Group Metadata Keys
  // ==========================================
  CHAT_METADATA: (chatId) => `chat:meta:${chatId}`,
  GROUP_DETAILS: (groupId) => `group:details:${groupId}`,

  // 🔥 NEW: Chat Module Keys (As per Teacher's Strategy)
  CHAT_LIST: (userId) => `chat:list:${userId}`,
  CHAT_DETAIL: (chatId) => `chat:detail:${chatId}`,
  
  // ==========================================
  // 🔥 NEW: Group Module Cache Keys (For cacheService.js)
  // ==========================================
  getGroupDetailsKey: (groupId) => `group:${groupId}:details`,
  getGroupMembersPattern: (groupId) => `group:${groupId}:members*`,
  getUserGroupsKey: (userId) => `user:${userId}:groups`,
  
  // ==========================================
  // 🔥 NEW: Message Module Cache Keys
  // ==========================================
  getChatMessageKey: (targetId, page, limit) => `chat:${targetId}:messages:page:${page}:limit:${limit}`,
  getChatPatternKey: (targetId) => `chat:${targetId}:messages:*`,
  
  // ==========================================
  // Rate Limiting
  // ==========================================
  RATE_LIMIT: (ip, route) => `ratelimit:${route}:${ip}`,
};

module.exports = cacheKeys;