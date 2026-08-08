const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis').default;
const { redisClient } = require('../cache/redisClient'); 
const rateLimitConfig = require('../config/rateLimitConfig'); // Import your rules

// 🔥 NEW: Import your global constants
const { STATUS_CODES, ERROR_CODES } = require("../constants");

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
  // 🔥 FIXED: Replaced raw 429 with constant and added standard errorCode mapping
  res.status(options?.statusCode || STATUS_CODES.TOO_MANY_REQUESTS).json({
    success: false,
    message: message,
    errorCode: ERROR_CODES.SYS_002, // 🔥 NEW: Tells frontend a rate limit was hit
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
      handler: createRateLimitHandler(rateLimitConfig.global.message)
    });
  }
  return _globalLimiter(req, res, next);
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
      handler: createRateLimitHandler(rateLimitConfig.auth.message)
    });
  }
  return _authLimiter(req, res, next);
};

// ==========================================
// 🔥 NEW RATE LIMITERS
// ==========================================

let _uploadLimiter;
/**
 * Upload Rate Limiter
 * Prevents spamming Cloudinary and exhausting server bandwidth.
 */
exports.uploadLimiter = (req, res, next) => {
  if (!_uploadLimiter) {
    _uploadLimiter = rateLimit({
      windowMs: rateLimitConfig.upload.windowMs,
      max: rateLimitConfig.upload.max,
      standardHeaders: true,
      legacyHeaders: false,
      validate: false, 
      store: getLimiterStore('upload'), 
      // Uses hybrid so we can limit by authenticated userId first, then IP
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(rateLimitConfig.upload.message)
    });
  }
  return _uploadLimiter(req, res, next);
};

let _otpLimiter;
/**
 * OTP Rate Limiter
 * Prevents draining SMTP limits and email spam.
 */
exports.otpLimiter = (req, res, next) => {
  if (!_otpLimiter) {
    _otpLimiter = rateLimit({
      windowMs: rateLimitConfig.otp.windowMs,
      max: rateLimitConfig.otp.max,
      standardHeaders: true,
      legacyHeaders: false,
      validate: false, 
      store: getLimiterStore('otp'), 
      // Uses authKeyGenerator because OTPs are usually requested via an email body payload
      keyGenerator: authKeyGenerator, 
      handler: createRateLimitHandler(rateLimitConfig.otp.message)
    });
  }
  return _otpLimiter(req, res, next);
};


let _messageLimiter;
/**
 * Message Rate Limiter
 * Applied to messaging routes (Send, Edit, React) to prevent spamming the database.
 */
exports.messageLimiter = (req, res, next) => {
  if (!_messageLimiter) {
    _messageLimiter = rateLimit({
      windowMs: rateLimitConfig.message.windowMs,
      max: rateLimitConfig.message.max,
      standardHeaders: true,
      legacyHeaders: false,
      validate: false, 
      store: getLimiterStore('message'), 
      // 🔥 Uses hybridKeyGenerator to target the specific logged-in user's ID
      keyGenerator: hybridKeyGenerator, 
      handler: createRateLimitHandler(rateLimitConfig.message.message)
    });
  }
  return _messageLimiter(req, res, next);
};

let _chatLimiter;
/**
 * Chat Rate Limiter
 * Applied to chat container routes (Create, Archive, Pin, Mute) to prevent DB spam.
 */
exports.chatLimiter = (req, res, next) => {
  if (!_chatLimiter) {
    _chatLimiter = rateLimit({
      windowMs: rateLimitConfig.chat.windowMs,
      max: rateLimitConfig.chat.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('chat'), 
      keyGenerator: hybridKeyGenerator, // 🔥 Uses User ID perfectly
      handler: createRateLimitHandler(rateLimitConfig.chat.message)
    });
  }
  return _chatLimiter(req, res, next);
};

let _profileLimiter;
exports.profileLimiter = (req, res, next) => {
  if (!_profileLimiter) {
    _profileLimiter = rateLimit({
      windowMs: rateLimitConfig.profile.windowMs,
      max: rateLimitConfig.profile.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('profile'), 
      keyGenerator: hybridKeyGenerator, // 🔥 Uses User ID perfectly
      handler: createRateLimitHandler(rateLimitConfig.profile.message)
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
      keyGenerator: hybridKeyGenerator, // 🔥 Uses User ID perfectly
      handler: createRateLimitHandler(rateLimitConfig.group.message)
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
      keyGenerator: hybridKeyGenerator, // 🔥 Uses User ID perfectly
      handler: createRateLimitHandler(rateLimitConfig.user.message)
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
      keyGenerator: hybridKeyGenerator, // 🔥 Uses User ID perfectly
      handler: createRateLimitHandler(rateLimitConfig.settings.message)
    });
  }
  return _settingsLimiter(req, res, next);
};

let _healthLimiter;
exports.healthLimiter = (req, res, next) => {
  if (!_healthLimiter) {
    _healthLimiter = rateLimit({
      windowMs: rateLimitConfig.health.windowMs,
      max: rateLimitConfig.health.max,
      standardHeaders: true, legacyHeaders: false, validate: false, 
      store: getLimiterStore('health'), 
      keyGenerator: (req) => req.ip, // 🔥 Health routes are public, so strictly limit by IP
      handler: createRateLimitHandler(rateLimitConfig.health.message)
    });
  }
  return _healthLimiter(req, res, next);
};