const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis').default;
const { redisClient } = require('../cache/redisClient'); 
const rateLimitConfig = require('../config/rateLimitConfig'); // Import your rules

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
const authKeyGenerator = (req) => req.body?.email?.toLowerCase() || req.ip;

/**
 * Standardized Error Handler for rate limiting.
 * Returns a 429 Too Many Requests response with a retry timer.
 */
const createRateLimitHandler = (message) => (req, res, next, options) => {
  res.status(options?.statusCode || 429).json({
    success: false,
    message: message,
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