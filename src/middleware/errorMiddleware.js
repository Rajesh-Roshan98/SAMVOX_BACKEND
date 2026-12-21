const logger = require("../config/loggerConfig");
const envConfig = require("../config/envConfig");

// 🔥 NEW: Import your global constants
const { STATUS_CODES, API_MESSAGES, ERROR_CODES } = require("../constants");

/**
 * Global Error Handler Middleware
 * Catches all unhandled errors, formats them, and sends a clean JSON response.
 */
const errorHandler = (err, req, res, next) => {
  // 🔥 FIXED: Defaults map to our constants
  let statusCode = err.statusCode || STATUS_CODES.INTERNAL_SERVER_ERROR;
  let message = err.message || API_MESSAGES.SERVER_ERROR;
  
  let errors = err.errors || []; 
  
  // 🔥 CRITICAL ADDITION: Extract the custom errorCode from ApiError (or assign a default system failure code)
  let errorCode = err.errorCode || ERROR_CODES.SYS_000; 

  // 1. Mongoose Bad ObjectId (e.g., searching for a user with an invalid ID format)
  if (err.name === "CastError") {
    statusCode = STATUS_CODES.BAD_REQUEST;
    message = API_MESSAGES.NOT_FOUND;
    errorCode = ERROR_CODES.SYS_003;
  }

  // 2. Mongoose Duplicate Key (e.g., registering with an email or username that already exists)
  if (err.code === 11000) {
    statusCode = STATUS_CODES.CONFLICT;
    const field = err.keyValue ? Object.keys(err.keyValue)[0] : "";
    const publicFields = ["email", "username"];
    message = publicFields.includes(field)
      ? `An account with that ${field} already exists.`
      : "Unable to complete your request right now. Please try again.";
    errorCode = ERROR_CODES.SYS_004;
  }

  // 3. Mongoose Validation Error (e.g., missing a required field)
  if (err.name === "ValidationError") {
    statusCode = STATUS_CODES.BAD_REQUEST;
    message = Object.values(err.errors).map((val) => val.message).join(", ");
    errors = Object.values(err.errors).map((val) => val.message);
    errorCode = ERROR_CODES.SYS_005;
  }

  // 4. Log the full internal error for server debugging
  logger.error(
    `[${req.method}] ${req.originalUrl} >> Status: ${statusCode}, Code: ${errorCode}, Message: ${err.message || message}, IP: ${req.ip}`
  );

  // Never expose raw unhandled 500 error strings to clients
  const clientMessage =
    statusCode >= STATUS_CODES.INTERNAL_SERVER_ERROR && !err.isOperational
      ? API_MESSAGES.SERVER_ERROR
      : message;

  // 5. Send the sanitized response to the frontend
  res.status(statusCode).json({
    success: false,
    message: clientMessage,
    errorCode, // 🔥 THE BRIDGE: This is how your React frontend finally receives AUTH_001 or FILE_002!
    requestId: req.id, // 🔥 TRACEABILITY: Passes the request correlation ID back to the user/client
    errors, 
    // SECURITY: Never expose the stack trace in production!
    stack: envConfig.isProduction ? undefined : err.stack,
  });
};

module.exports = errorHandler;