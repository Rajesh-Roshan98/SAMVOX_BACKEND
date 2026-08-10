const features = require("../config/features");

// 🔥 Constants imported perfectly
const { STATUS_CODES, API_MESSAGES, ERROR_CODES } = require("../constants");

/**
 * Advanced Maintenance Mode Middleware Factory
 * @param {string} moduleName - The specific feature to check (e.g., 'chat', 'uploads')
 */
const requireMaintenanceCheck = (moduleName = null) => {
  return (req, res, next) => {
    // 1. GLOBAL CHECK: The ultimate override (Skips health check so it can report accurately)
    // ✅ Blocks ALL requests when global maintenance is active
    // ✅ Sets official RFC 7231 header alongside JSON payload
    if (features.globalMaintenance) {
      res.setHeader("Retry-After", 900); // 15 minutes in seconds

      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        message: API_MESSAGES.MAINTENANCE_ACTIVE,
        errorCode: ERROR_CODES.SYS_001,
        retryAfter: 900
      });
    }

    // 2. ENDPOINT CHECK: Surgical block for specific API endpoints (e.g. GET:/API/V1/SETTINGS/CONTACT)
    // Strip trailing slash if present (except for root '/')
    const cleanPath = req.originalUrl.split('?')[0].replace(/\/$/, "") || "/";
    const currentRequestKey = `${req.method}:${cleanPath}`.toUpperCase();

    if (features.disabledEndpoints && features.disabledEndpoints.includes(currentRequestKey)) {
      res.setHeader("Retry-After", 300); // 5 minutes in seconds

      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        message: API_MESSAGES.ENDPOINT_MAINTENANCE_ACTIVE,
        errorCode: ERROR_CODES.SYS_001,
        retryAfter: 300
      });
    }

    // 3. FEATURE CHECK: Surgical block for specific modules
    if (moduleName && features.modules[moduleName]) {
      res.setHeader("Retry-After", 300); // RFC 7231 standard (seconds)

      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        // Dynamically creates messages like "Uploads services are currently undergoing maintenance."
        message: `${moduleName.charAt(0).toUpperCase() + moduleName.slice(1)} services are currently undergoing maintenance.`,
        errorCode: ERROR_CODES.SYS_001,
        retryAfter: 300 // 5 minutes for smaller feature-level maintenance
      });
    }

    // 4. ALL CLEAR: If neither maintenance flag is tripped, proceed normally.
    next();
  };
};

module.exports = requireMaintenanceCheck;