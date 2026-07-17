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
    if (features.globalMaintenance && req.originalUrl !== '/api/v1/health') {
      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        message: API_MESSAGES.MAINTENANCE_ACTIVE,
        errorCode: ERROR_CODES.SYS_001,
        retryAfter: 900 // 15 minutes
      });
    }

    // 2. FEATURE CHECK: Surgical block for specific modules
    if (moduleName && features.modules[moduleName]) {
      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        // Dynamically creates messages like "Uploads services are currently undergoing maintenance."
        message: `${moduleName.charAt(0).toUpperCase() + moduleName.slice(1)} services are currently undergoing maintenance.`,
        errorCode: ERROR_CODES.SYS_001,
        retryAfter: 300 // 5 minutes for smaller feature-level maintenance
      });
    }

    // 3. ALL CLEAR: If neither maintenance flag is tripped, proceed normally.
    next();
  };
};

module.exports = requireMaintenanceCheck;