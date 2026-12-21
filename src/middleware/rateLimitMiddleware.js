const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis').default;
const { redisClient } = require('../cache/redisClient'); 
const rateLimitConfig = require('../config/rateLimitConfig'); // Pure numerical config

// 🔥 NEW: Imported API_MESSAGES to handle responses locally (Option 2 Architecture)
const { STATUS_CODES, ERROR_CODES, API_MESSAGES } = require("../constants");

/**
 * Dynamically generates a Redis store for the rate limiter.
 * Falls back to memory-based limiting if Redis is down.
 * @param {string} prefixName - The Redis key prefix (e.g., 'global', 'auth')
 * @returns {RedisStore|undefined}
 */
const getLimiterStore = (prefixName) => {
  if (redisClient && redisClient.isReady) {
    return new RedisStore({
      sendCommand: (...args) => redisClient.sendCommand(args),
      prefix: `chat_rate_limit:${prefixName}:`, 
    });
  }
  return undefined; // Falls back to memory if Redis is down
};

/**
 * Generates a unique key based on the user's ID or IP address.
 */
const hybridKeyGenerator = (req) => req.user?.userId || req.ip;

/**
 * Generates a unique key based on the provided email (for login attempts) or IP address.
 */
const authKeyGenerator = (req) => req.ip;

/**
 * Standardized Error Handler for rate limiting.
 * Returns a 429 Too Many Requests response with a retry timer.
 */
const createRateLimitHandler = (message) => (req, res, next, options) => {
  // 🔥 FIXED: Mirroring the ApiResponse structure explicitly while keeping your custom fields
  const statusCode = options?.statusCode || STATUS_CODES.TOO_MANY_REQUESTS;
  res.status(statusCode).json({
    success: false,
    statusCode: statusCode,
    message: message,
    data: null,
    errorCode: ERROR_CODES.SYS_002, // Tells frontend a rate limit was hit
    retryAfter: res.getHeader('Retry-After') || Math.ceil(options.windowMs / 1000)
  });
};

// ==========================================
// EXPORTED MIDDLEWARE (Lightweight & Clean)
// ==========================================

let _globalLimiter;
/**
 * Global Rate Limiter
 * Applied to all general routes to prevent basic DDoS and spam.
 */
exports.globalLimiter = (req, res, next) => {
  if (!_globalLimiter) {
    _globalLimiter = rateLimit({
      windowMs: rateLimitConfig.global.windowMs,
      max: rateLimitConfig.global.max,
      standardHeaders: true, 
      legacyHeaders: false,
      validate: false, 
      store: getLimiterStore('global'), 
      keyGenerator: hybridKeyGenerator,
      skip: (req) => req.originalUrl.includes('/health'), 
      // 🔥 FIX: Hardcoded or constant message replaces config lookup
      handler: createRateLimitHandler(API_MESSAGES.GLOBAL_RATE_LIMIT)
    });
  }
  return _globalLimiter(req, res, next);
};

let _healthLimiter;
exports.healthLimiter = (req, res, next) => {
  if (!_healthLimiter) {
    _healthLimiter = rateLimit({
      windowMs: rateLimitConfig.health.windowMs,
      max: rateLimitConfig.health.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('health'), 
      keyGenerator: (req) => req.ip, 
      handler: createRateLimitHandler(API_MESSAGES.HEALTH_RATE_LIMIT)
    });
  }
  return _healthLimiter(req, res, next);
};

let _authLimiter;
/**
 * Auth Rate Limiter
 * Stricter limits applied to login/register routes to prevent brute-force attacks.
 */
exports.authLimiter = (req, res, next) => {
  if (!_authLimiter) {
    _authLimiter = rateLimit({
      windowMs: rateLimitConfig.auth.windowMs,
      max: rateLimitConfig.auth.max,
      standardHeaders: true,
      legacyHeaders: false,
      validate: false, 
      store: getLimiterStore('auth'), 
      keyGenerator: authKeyGenerator, 
      // 🔥 FIX: Hardcoded or constant message replaces config lookup
      handler: createRateLimitHandler(API_MESSAGES.AUTH_RATE_LIMIT)
    });
  }
  return _authLimiter(req, res, next);
};

let _otpLimiter;
exports.otpLimiter = (req, res, next) => {
  if (!_otpLimiter) {
    _otpLimiter = rateLimit({
      windowMs: rateLimitConfig.otp.windowMs,
      max: rateLimitConfig.otp.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('otp'), 
      keyGenerator: authKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.OTP_RATE_LIMIT)
    });
  }
  return _otpLimiter(req, res, next);
};

let _passwordResetLimiter;
/**
 * Password Reset Limiter
 * Secures forgot-password and reset-password routes from email spam attacks.
 */
exports.passwordResetLimiter = (req, res, next) => {
  if (!_passwordResetLimiter) {
    _passwordResetLimiter = rateLimit({
      windowMs: rateLimitConfig.passwordReset.windowMs,
      max: rateLimitConfig.passwordReset.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('passwordReset'), 
      keyGenerator: authKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.PASSWORD_RESET_RATE_LIMIT)
    });
  }
  return _passwordResetLimiter(req, res, next);
};

let _sessionLimiter;
/**
 * Session Limiter
 * Prevents automated scripts from brute-forcing active device checks.
 */
exports.sessionLimiter = (req, res, next) => {
  if (!_sessionLimiter) {
    _sessionLimiter = rateLimit({
      windowMs: rateLimitConfig.session.windowMs,
      max: rateLimitConfig.session.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('session'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.SESSION_RATE_LIMIT)
    });
  }
  return _sessionLimiter(req, res, next);
};

let _messageLimiter;
exports.messageLimiter = (req, res, next) => {
  if (!_messageLimiter) {
    _messageLimiter = rateLimit({
      windowMs: rateLimitConfig.message.windowMs,
      max: rateLimitConfig.message.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('message'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.MESSAGE_RATE_LIMIT)
    });
  }
  return _messageLimiter(req, res, next);
};

let _chatLimiter;
exports.chatLimiter = (req, res, next) => {
  if (!_chatLimiter) {
    _chatLimiter = rateLimit({
      windowMs: rateLimitConfig.chat.windowMs,
      max: rateLimitConfig.chat.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('chat'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.CHAT_RATE_LIMIT)
    });
  }
  return _chatLimiter(req, res, next);
};

let _uploadLimiter;
exports.uploadLimiter = (req, res, next) => {
  if (!_uploadLimiter) {
    _uploadLimiter = rateLimit({
      windowMs: rateLimitConfig.upload.windowMs,
      max: rateLimitConfig.upload.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('upload'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.UPLOAD_RATE_LIMIT)
    });
  }
  return _uploadLimiter(req, res, next);
};

let _profileLimiter;
exports.profileLimiter = (req, res, next) => {
  if (!_profileLimiter) {
    _profileLimiter = rateLimit({
      windowMs: rateLimitConfig.profile.windowMs,
      max: rateLimitConfig.profile.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('profile'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.PROFILE_RATE_LIMIT)
    });
  }
  return _profileLimiter(req, res, next);
};

let _groupLimiter;
exports.groupLimiter = (req, res, next) => {
  if (!_groupLimiter) {
    _groupLimiter = rateLimit({
      windowMs: rateLimitConfig.group.windowMs,
      max: rateLimitConfig.group.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('group'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.GROUP_RATE_LIMIT)
    });
  }
  return _groupLimiter(req, res, next);
};

let _userLimiter;
exports.userLimiter = (req, res, next) => {
  if (!_userLimiter) {
    _userLimiter = rateLimit({
      windowMs: rateLimitConfig.user.windowMs,
      max: rateLimitConfig.user.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('user'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.USER_RATE_LIMIT)
    });
  }
  return _userLimiter(req, res, next);
};

let _settingsLimiter;
exports.settingsLimiter = (req, res, next) => {
  if (!_settingsLimiter) {
    _settingsLimiter = rateLimit({
      windowMs: rateLimitConfig.settings.windowMs,
      max: rateLimitConfig.settings.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('settings'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.SETTINGS_RATE_LIMIT)
    });
  }
  return _settingsLimiter(req, res, next);
};

let _dataExportLimiter;
/**
 * Data Export Limiter
 * Protects BullMQ and server memory from repeated heavy ZIP generation tasks.
 */
exports.dataExportLimiter = (req, res, next) => {
  if (!_dataExportLimiter) {
    _dataExportLimiter = rateLimit({
      windowMs: rateLimitConfig.dataExport.windowMs,
      max: rateLimitConfig.dataExport.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('dataExport'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.DATA_EXPORT_RATE_LIMIT)
    });
  }
  return _dataExportLimiter(req, res, next);
};

let _notificationLimiter;
exports.notificationLimiter = (req, res, next) => {
  if (!_notificationLimiter) {
    _notificationLimiter = rateLimit({
      windowMs: rateLimitConfig.notification.windowMs,
      max: rateLimitConfig.notification.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('notification'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.GLOBAL_RATE_LIMIT)
    });
  }
  return _notificationLimiter(req, res, next);
};

let _readNotificationLimiter;
exports.readNotificationLimiter = (req, res, next) => {
  if (!_readNotificationLimiter) {
    _readNotificationLimiter = rateLimit({
      windowMs: rateLimitConfig.readNotification.windowMs,
      max: rateLimitConfig.readNotification.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('read_notification'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.READ_NOTIFICATION_LIMIT)
    });
  }
  return _readNotificationLimiter(req, res, next);
};

let _deleteNotificationLimiter;
exports.deleteNotificationLimiter = (req, res, next) => {
  if (!_deleteNotificationLimiter) {
    _deleteNotificationLimiter = rateLimit({
      windowMs: rateLimitConfig.deleteNotification.windowMs,
      max: rateLimitConfig.deleteNotification.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('delete_notification'), 
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(API_MESSAGES.DELETE_NOTIFICATION_LIMIT)
    });
  }
  return _deleteNotificationLimiter(req, res, next);
};

let _contactLimiter;
/**
- Contact Us Rate Limiter
- Strict IP-based limit for unauthenticated public contact form submissions.
 */
exports.contactLimiter = (req, res, next) => {
  if (!_contactLimiter) {
    _contactLimiter = rateLimit({
      windowMs: rateLimitConfig.contact.windowMs,
      max: rateLimitConfig.contact.max,
      standardHeaders: true,
      legacyHeaders: false,
      validate: false,
      store: getLimiterStore('contact'),
      keyGenerator: authKeyGenerator,
      handler: createRateLimitHandler(API_MESSAGES.CONTACT_RATE_LIMIT)
    });
  }
  return _contactLimiter(req, res, next);
};

/**
 * Universal dynamic rate limit middleware dispatcher.
 * Covers every module and alias across the application.
 */
exports.rateLimitMiddleware = (type) => {
  switch (type) {
    // Auth & Session
    case 'auth':
      return exports.authLimiter;
    case 'otp':
      return exports.otpLimiter;
    case 'passwordReset':
    case 'password_reset':
      return exports.passwordResetLimiter;
    case 'session':
      return exports.sessionLimiter;

    // Infrastructure & Diagnostics
    case 'health':
      return exports.healthLimiter;

    // Chat, Messaging & Media
    case 'message':
    case 'messages':
      return exports.messageLimiter;
    case 'chat':
    case 'chats':
      return exports.chatLimiter;
    case 'upload':
    case 'media':
      return exports.uploadLimiter;

    // Users, Profiles & Groups
    case 'profile':
      return exports.profileLimiter;
    case 'group':
    case 'groups':
      return exports.groupLimiter;
    case 'user':
    case 'users':
      return exports.userLimiter;

    // Settings & Export
    case 'settings':
      return exports.settingsLimiter;
    case 'dataExport':
    case 'data_export':
      return exports.dataExportLimiter;

    // Notification Module (Section 15)
    case 'notification':
    case 'notifications':
      return exports.notificationLimiter;
    case 'read_notifications':
    case 'readNotification':
    case 'read_notification':
      return exports.readNotificationLimiter;
    case 'delete_notifications':
    case 'deleteNotification':
    case 'delete_notification':
      return exports.deleteNotificationLimiter;

    // Public Contact Us
    case 'contact':
      return exports.contactLimiter;

    // Fallback
    default:
      return exports.globalLimiter;
  }
};