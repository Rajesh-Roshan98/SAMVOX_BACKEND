/**
 * Centralized Redis Key Generators
 * Ensures consistency and prevents typos across the application.
 */

const cacheKeys = {
  // ==========================================
  // Auth, User & Profile Keys
  // ==========================================
  USER_PROFILE: (userId) => `user:profile:${userId}`,
  USER_SEARCH: (query, page = 1, limit = 10) => `user:search:${query}:page:${page}:limit:${limit}`,
  USER_PRESENCE: (userId) => `user:presence:${userId}`,
  USER_SETTINGS: (userId) => `user:settings:${userId}`,
  USER_STATUS: (userId) => `user:status:${userId}`, 
  
  // 🔥 FIX: Added the missing keys that cacheService.js is looking for!
  getPrivateProfileKey: (userId) => `profile:private:${userId}`,
  getPublicProfileKey: (username) => `profile:public:${username}`,
  
  // 🔥 NEW: Teacher's Strategy & User Module Cache Keys
  USER_BLOCKED: (userId) => `user:blocked:${userId}`,
  USER_MUTED: (userId) => `user:muted:${userId}`,
  USER_RECENT_CONTACTS: (userId) => `user:recent_contacts:${userId}`,
  USER_SUGGESTIONS: (userId) => `user:suggestions:${userId}`,
  USER_MUTUAL_GROUPS: (userAId, userBId) => `user:mutual_groups:${userAId}:${userBId}`,

  // 🔥 UPGRADED: Explicit Pattern for invalidating all user caches safely (O(1) deletion)
  getUserKeys: (userId) => [
    `user:settings:${userId}`,
    `user:settings:privacy:${userId}`,
    `user:profile:${userId}`,
    `user:presence:${userId}`,
    `user:status:${userId}`,
    `user:blocked:${userId}`,
    `user:muted:${userId}`,
    `user:recent_contacts:${userId}`,
    `user:suggestions:${userId}`,
    `user:${userId}:groups`,
    `chat:list:${userId}`,
    `notification:unread_count:${userId}:*`,
    `notification:list:${userId}:*`
  ],

  USER_SESSIONS: (userId) => `auth:sessions:${userId}`,
  REFRESH_TOKEN: (token) => `auth:refresh:${token}`,
  OTP_CODE: (email) => `auth:otp:${email}`,
  // 🔥 NEW: Auth Security & Rate Limiting Keys
  OTP_COOLDOWN: (email) => `auth:otp_cooldown:${email}`, 
  LOGIN_ATTEMPTS: (identifier) => `auth:login_attempts:${identifier}`, // Tracks failed attempts by IP or Email
  TOKEN_BLACKLIST: (tokenSignature) => `auth:blacklist:${tokenSignature}`, // For revoking access tokens
  MFA_SESSION: (mfaToken) => `auth:mfa_session:${mfaToken}`, // Temp challenge state before 2FA login OTP is verified
  STEP_UP_VERIFICATION: (userId, token) => `auth:stepup_verified:${userId}:${token}`,

  // ==========================================
  // 🔥 SETTINGS MODULE KEYS
  // ==========================================
  USER_SETTINGS_PRIVACY: (userId) => `user:settings:privacy:${userId}`,
  DATA_EXPORT_COOLDOWN: (userId) => `settings:export_cooldown:${userId}`,

  // ==========================================
  // 🔥 NOTIFICATION MODULE CACHE KEYS (Section 14)
  // ==========================================
  NOTIFICATION_UNREAD_COUNT: (userId, category = "all") => `notification:unread_count:${userId}:${category}`,
  NOTIFICATION_LIST: (userId, page = 1, limit = 20, category = "all") => `notification:list:${userId}:cat:${category}:p:${page}:l:${limit}`,
  NOTIFICATION_LIST_PATTERN: (userId) => `notification:list:${userId}:*`,
  NOTIFICATION_CATEGORY_BREAKDOWN: (userId) => `notification:breakdown:${userId}`,

  // ==========================================
  // 🔥 WebRTC Calling Module Keys (100% Free Peer-to-Peer)
  // ==========================================
  CALL_SESSION: (callId) => `call:session:${callId}`,
  USER_ACTIVE_CALL: (userId) => `user:active_call:${userId}`,
  SOCKET_CALL_LIMIT: (userId) => `ratelimit:socket_call:${userId}`,

  // ==========================================
  // 🔥 Worker & Background Safety Keys
  // ==========================================
  NOTIFICATION_IDEMPOTENCY: (key) => `notif:idempotency:${key}`,
  USER_LIVE_LOCATION: (userId) => `location:live:${userId}`,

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
  CHAT_MESSAGES: (chatId) => `chat:${chatId}:messages`,
  
  // ==========================================
  // Rate Limiting
  // ==========================================
  RATE_LIMIT: (ip, route) => `ratelimit:${route}:${ip}`,
  SOCKET_MESSAGE_LIMIT: (userId) => `ratelimit:socket_msg:${userId}`,
  SOCKET_CONNECTION_LIMIT: (userId) => `ratelimit:socket_conn:${userId}`,
  SOCKET_GROUP_LIMIT: (userId) => `ratelimit:socket_group:${userId}`,
  SOCKET_SEEN_LIMIT: (userId) => `ratelimit:socket_seen:${userId}`,
  SOCKET_TYPING_LIMIT: (userId) => `ratelimit:socket_typing:${userId}`,
  SOCKET_REACTION_LIMIT: (userId) => `ratelimit:socket_reaction:${userId}`,
  SOCKET_NOTIFICATION_LIMIT: (userId) => `ratelimit:socket_notif:${userId}`,
  READ_NOTIFICATION_LIMIT: (userId) => `ratelimit:notif_read:${userId}`,
  DELETE_NOTIFICATION_LIMIT: (userId) => `ratelimit:notif_del:${userId}`,
  NOTIFICATION_DEBOUNCE_LOCK: (recipientId, groupKey) => `notif_lock:${recipientId}:${groupKey}`,
  SEEN_DEBOUNCE_LOCK: (userId, targetId) => `seen_lock:${userId}:${targetId}`,
  TYPING_THROTTLE_LOCK: (userId, targetId) => `typing:${userId}:${targetId}`,

  // ==========================================
  // Contact Us Module Keys
  // ==========================================
  CONTACT_COOLDOWN: (email) => `contact:cooldown:${email}`,
  CONTACT_DUPLICATE_HASH: (hash) => `contact:dup:${hash}`,
};

module.exports = cacheKeys;