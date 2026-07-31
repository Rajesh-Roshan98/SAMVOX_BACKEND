const CacheService = require("../../services/cacheService");
const logger = require("../../config/loggerConfig");
const ApiError = require("../../utils/ApiError"); // 🔥 Imported ApiError perfectly
const { ERROR_CODES, SOCKET_EVENTS, API_MESSAGES, STATUS_CODES } = require("../../constants"); 

/**
 * Centralized Socket Rate Limiter Middleware
 * Intercepts every incoming socket event and checks Redis limits before proceeding.
 * 
 * @param {Object} socket - The connected Socket.io instance
 * @returns {Function} - The middleware function for socket.use()
 */
const socketRateLimiter = (socket) => async ([event, payload], next) => {
  try {
    // 1. Whitelist completely passive events that don't trigger heavy logic or broadcasts
    // 🔥 TEACHER FIX #2: Removed hardcoded typing strings from here.
    const ignoredEvents = [
      "disconnect", 
      "leave_active_chats"
    ];
    
    if (ignoredEvents.includes(event)) {
      return next();
    }

    // 2. Safely extract the user ID
    const userId = socket.user?._id || socket.user?.userId;
    if (!userId) {
      // 🔥 FIXED: Now using your custom ApiError and STATUS_CODES!
      return next(new ApiError(STATUS_CODES.UNAUTHORIZED, API_MESSAGES.UNAUTHORIZED));
    }

    // 3. Check the Redis limit
    let isAllowed = true;

    // ==========================================
    // 🔥 TEACHER FIX #1: EVENT ROUTING TO DEDICATED BUCKETS
    // Replaces the generic bucket with our new dedicated CacheService methods!
    // ==========================================
    if (event === SOCKET_EVENTS.TYPING_START || event === SOCKET_EVENTS.TYPING_STOP) {
      isAllowed = await CacheService.checkSocketTypingLimit(userId);
    } 
    else if (event === SOCKET_EVENTS.MESSAGE_REACTION || event === SOCKET_EVENTS.MESSAGE_REACTION_REMOVED) {
      isAllowed = await CacheService.checkSocketReactionLimit(userId);
    } 
    else if (event === SOCKET_EVENTS.MESSAGE_SEEN) {
      isAllowed = await CacheService.checkSocketSeenLimit(userId);
    } 
    else if (event === SOCKET_EVENTS.MESSAGE_SEND || event === SOCKET_EVENTS.MESSAGE_EDITED) {
      // 🔥 FIXED: Changed duplicate REACTION check to MESSAGE_SEND
      isAllowed = await CacheService.checkSocketMessageLimit(userId);
    } 
    else if (typeof event === 'string' && event.startsWith("group:")) {
      // 🔥 FIXED: Changed "GROUP_" to "group:" to match your socketEvents.js format
      isAllowed = await CacheService.checkSocketGroupLimit(userId);
    } 
    else if (SOCKET_EVENTS.HIGH_VOLUME_EVENTS && SOCKET_EVENTS.HIGH_VOLUME_EVENTS.includes(event)) {
      // 🔥 Kept your exact existing HIGH_VOLUME_EVENTS logic as a fallback!
      isAllowed = await CacheService.checkSocketSeenLimit(userId);
    } 
    else {
      // General fallback for unknown/custom events
      isAllowed = await CacheService.checkSocketConnectionLimit(userId);
    }

    // 4. Block the packet if they are spamming
    if (!isAllowed) {
      logger.warn(`🛑 Rate limit blocked socket event '${event}' from user: ${userId}`);

      // 🔥 FIXED: Hardcoded strings removed. Now completely dynamic!
      socket.emit(SOCKET_EVENTS.ERROR, {
        eventBlocked: event,
        error: API_MESSAGES.SOCKET_RATE_LIMIT,
        errorCode: ERROR_CODES?.SYS_002
      });

      // ⛔ Return without calling next(). This drops the packet into the void!
      return; 
    }

    // 5. User is safe. Pass the packet to the actual handler!
    next();
    
  } catch (error) {
    logger.error(`❌ Socket Rate Limiter Error: ${error.message}`);
    // 🔥 Enterprise "Fail Open" Strategy:
    // If Redis temporarily crashes, we don't want to paralyze the entire chat system.
    // We log the error above, but let the message pass through to keep the app online.
    next();
  }
};

module.exports = socketRateLimiter;