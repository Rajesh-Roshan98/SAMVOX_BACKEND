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

  // ==========================================
  // 🔥 NEW: Multi-Device & Security Context
  // ==========================================
  
  // 1. Extract IP Address securely (Bypasses proxies/load balancers like Cloudflare)
  const clientIp = req.headers["x-forwarded-for"]?.split(',')[0]?.trim() 
    || req.socket?.remoteAddress 
    || req.ip 
    || "Unknown IP";

  // 2. Extract standard User-Agent (Browser/OS info)
  const userAgent = req.headers["user-agent"] || "Unknown Device";

  // 3. Extract custom Multi-Session headers (Frontend will send these)
  const deviceId = req.headers["x-device-id"] || null;
  const deviceName = req.headers["x-device-name"] || null;

  // Attach all metadata to the request object so DTOs and Services can grab them instantly
  req.clientIp = clientIp;
  req.userAgent = userAgent;
  req.deviceId = deviceId;
  req.deviceName = deviceName;
  
  next();
};

module.exports = requestContext;