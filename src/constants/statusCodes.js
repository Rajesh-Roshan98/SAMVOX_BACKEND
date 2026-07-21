/**
 * Standard HTTP Status Codes
 */
const STATUS_CODES = Object.freeze({
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  NOT_MODIFIED: 304, // 🔥 NEW: Crucial for Profile/Avatar caching

  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  PAYMENT_REQUIRED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  NOT_ACCEPTABLE: 406, 
  CONFLICT: 409,
  GONE: 410,                 // Phase 3: Expired/Disappearing messages
  PAYLOAD_TOO_LARGE: 413,    // 🔥 NEW: Crucial for Multer file size limits
  UNSUPPORTED_MEDIA_TYPE: 415, // 🔥 NEW: Crucial for rejecting .exe or bad file types
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,

  INTERNAL_SERVER_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
});

module.exports = STATUS_CODES;