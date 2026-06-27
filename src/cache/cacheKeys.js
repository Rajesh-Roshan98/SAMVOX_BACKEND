/**
 * Centralized Redis Key Generators
 * Ensures consistency and prevents typos across the application.
 */

const cacheKeys = {
  // User related keys
  USER_PROFILE: (userId) => `user:profile:${userId}`,
  USER_SETTINGS: (userId) => `user:settings:${userId}`,
  USER_STATUS: (userId) => `user:status:${userId}`, // e.g., online/offline/away
  
  // Auth & Session keys
  USER_SESSIONS: (userId) => `auth:sessions:${userId}`,
  REFRESH_TOKEN: (token) => `auth:refresh:${token}`,
  OTP_CODE: (email) => `auth:otp:${email}`,

  // Chat & Group keys
  CHAT_METADATA: (chatId) => `chat:meta:${chatId}`,
  GROUP_DETAILS: (groupId) => `group:details:${groupId}`,
  
  // Rate Limiting (if using Redis for rate limiting)
  RATE_LIMIT: (ip, route) => `ratelimit:${route}:${ip}`,
};

module.exports = cacheKeys;