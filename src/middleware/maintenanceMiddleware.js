const features = require("../config/features");
const { STATUS_CODES, API_MESSAGES, ERROR_CODES } = require("../constants");
const { capitalize } = require("../utils/helpers");

// Mapping table for Phase 2 & 3 feature flags and their centralized messages
const AUTH_FEATURE_MAP = {
  oauth: {
    flag: "enableOAuth",
    message: API_MESSAGES.OAUTH_DISABLED,
    paths: ["/google", "/github"],
  },
  "2fa": {
    flag: "enable2FA",
    message: API_MESSAGES.TWO_FACTOR_FEATURE_DISABLED,
    paths: ["/2fa"],
  },
};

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
    const cleanPath = req.originalUrl.split('?')[0].toLowerCase().replace(/\/$/, "") || "/";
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

    // 3. AUTH FEATURE FLAGS CHECK: Surgical block for upcoming phase features (OAuth & 2FA)
    // ✅ Intercepts routes globally based on .env feature toggles
    // ✅ Sets official RFC 7231 header alongside JSON payload
    if (!features.enableOAuth && (cleanPath.includes("/google") || cleanPath.includes("/github"))) {
      res.setHeader("Retry-After", 300); // 5 minutes in seconds

      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        message: AUTH_FEATURE_MAP.oauth.message,
        errorCode: ERROR_CODES.SYS_010,
        retryAfter: 300
      });
    }

    if (!features.enable2FA && cleanPath.includes("/2fa")) {
      res.setHeader("Retry-After", 300); // 5 minutes in seconds

      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        message: AUTH_FEATURE_MAP["2fa"].message,
        errorCode: ERROR_CODES.SYS_010,
        retryAfter: 300
      });
    }

    // 4. FEATURE CHECK: Surgical block for specific modules
    if (moduleName && features.modules[moduleName]) {
      res.setHeader("Retry-After", 300); // RFC 7231 standard (seconds)

      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({
        success: false,
        // Dynamically creates messages like "Uploads services are currently undergoing maintenance."
        message: `${capitalize(moduleName)} services are currently undergoing maintenance.`,
        errorCode: ERROR_CODES.SYS_001,
        retryAfter: 300 // 5 minutes for smaller feature-level maintenance
      });
    }

    // 5. ALL CLEAR: If neither maintenance flag is tripped, proceed normally.
    next();
  };
};

module.exports = requireMaintenanceCheck;