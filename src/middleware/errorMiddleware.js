const logger = require("../config/loggerConfig");

/**
 * Global Error Handler Middleware
 * Catches all unhandled errors, formats them, and sends a clean JSON response.
 */
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";
  
  // 🔥 FIX: Extract the 'errors' array from your custom ApiError class
  let errors = err.errors || []; 

  // 1. Mongoose Bad ObjectId (e.g., searching for a user with an invalid ID format)
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Resource not found. Invalid: ${err.path}`;
  }

  // 2. Mongoose Duplicate Key (e.g., registering with an email that already exists)
  if (err.code === 11000) {
    statusCode = 409; // Conflict
    const field = Object.keys(err.keyValue)[0];
    message = `An account with that ${field} already exists.`;
  }

  // 3. Mongoose Validation Error (e.g., missing a required field)
  if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors).map((val) => val.message).join(", ");
    // Optional enhancement: pass the detailed mongoose errors into our array
    errors = Object.values(err.errors).map((val) => val.message);
  }

  // 4. Log the error for your internal debugging
  logger.error(
    `[${req.method}] ${req.originalUrl} >> Status: ${statusCode}, Message: ${message}, IP: ${req.ip}`
  );

  // 5. Send the sanitized response to the frontend
  res.status(statusCode).json({
    success: false,
    message,
    errors, // 🔥 Added so the frontend can receive detailed validation lists!
    // 🔥 SECURITY: Never expose the stack trace in production!
    stack: process.env.NODE_ENV === "production" ? undefined : err.stack,
  });
};

module.exports = errorHandler;