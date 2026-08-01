const { generateRequestId } = require("../utils/requestId");

/**
 * Request Context Middleware
 * Assigns a unique trace ID (Correlation ID) to every incoming request.
 * This ensures that logs, errors, and database queries can be traced back to a specific user action.
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {Function} next - Express next middleware function
 */
const requestContext = (req, res, next) => {
  // Check if the frontend already sent a trace ID (useful for microservices), otherwise generate one
  const reqId = req.headers["x-request-id"] || generateRequestId();
  
  // Attach it to the request object so downstream controllers/services can use it
  req.id = reqId;
  
  // Attach it to the response headers so the frontend can display it in error popups
  res.setHeader("x-request-id", reqId);

  next();
};

module.exports = requestContext;