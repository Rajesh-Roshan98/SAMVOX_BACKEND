const { STATUS_CODES, API_MESSAGES, ERROR_CODES } = require("../constants");
const ApiError = require("../utils/ApiError");
const AccessControl = require("../permissions/accessControl");

/**
 * Enterprise Role-Based Access Control (RBAC) Middleware Factory
 * Guards routes based on global system roles (e.g., 'admin', 'moderator', 'user').
 * 
 * Supports single role, multiple roles, or array of roles:
 * @example roleMiddleware(ROLES.SYSTEM.ADMIN)
 * @example roleMiddleware(ROLES.SYSTEM.ADMIN, ROLES.SYSTEM.MODERATOR)
 * @example roleMiddleware([ROLES.SYSTEM.ADMIN, ROLES.SYSTEM.MODERATOR])
 * 
 * @param {...(string|string[])} allowedRoles - One or more authorized system roles
 * @returns {Function} Express middleware handler
 */
const roleMiddleware = (...allowedRoles) => {
  // 🔥 Flatten array in case an array was passed: e.g. roleMiddleware(['admin', 'moderator'])
  const roles = allowedRoles.flat(Infinity);

  return (req, res, next) => {
    // 1. Context Verification Guard: Ensure authMiddleware ran and populated user context
    if (!req.user || !req.user.role) {
      return next(
        new ApiError(
          STATUS_CODES.UNAUTHORIZED,
          API_MESSAGES.UNAUTHORIZED || "Unauthorized: User context is missing.",
          [],
          ERROR_CODES.AUTH_015
        )
      );
    }

    // 2. Account Standing Defense-in-Depth Guard: Ensure account is active
    if (req.user.isActive === false) {
      return next(
        new ApiError(
          STATUS_CODES.FORBIDDEN,
          API_MESSAGES.ACCOUNT_SUSPENDED || "Forbidden: Account is suspended or inactive.",
          [],
          ERROR_CODES.AUTH_024
        )
      );
    }

    // 3. System Role Guard: Check if user's role is in the allowed list
    if (roles.length > 0 && !roles.includes(req.user.role)) {
      return next(
        new ApiError(
          STATUS_CODES.FORBIDDEN,
          API_MESSAGES.FORBIDDEN || "Forbidden: You do not have the required permissions.",
          [],
          ERROR_CODES.AUTH_016
        )
      );
    }

    // 4. Authorized: Pass control to the next handler
    next();
  };
};

/**
 * Enterprise Granular Action Permission Middleware Factory (Discord / Telegram pattern)
 * Guards routes based on specific system capabilities (e.g., MANAGE_USERS, DELETE_ANY_MESSAGE).
 * 
 * @example roleMiddleware.requirePermission(PERMISSIONS.DELETE_ANY_MESSAGE)
 * 
 * @param {string} requiredPermission - Granular permission key from PERMISSIONS constants
 * @returns {Function} Express middleware handler
 */
roleMiddleware.requirePermission = (requiredPermission) => {
  return (req, res, next) => {
    // 1. Context Verification Guard
    if (!req.user || !req.user.role) {
      return next(
        new ApiError(
          STATUS_CODES.UNAUTHORIZED,
          API_MESSAGES.UNAUTHORIZED || "Unauthorized: User context is missing.",
          [],
          ERROR_CODES.AUTH_015
        )
      );
    }

    // 2. Account Standing Guard
    if (req.user.isActive === false) {
      return next(
        new ApiError(
          STATUS_CODES.FORBIDDEN,
          API_MESSAGES.ACCOUNT_SUSPENDED || "Forbidden: Account is suspended or inactive.",
          [],
          ERROR_CODES.AUTH_024
        )
      );
    }

    // 3. Check granular system capability via AccessControl
    const hasPermission = AccessControl.hasSystemPermission(req.user.role, requiredPermission);
    if (!hasPermission) {
      return next(
        new ApiError(
          STATUS_CODES.FORBIDDEN,
          API_MESSAGES.FORBIDDEN || "Forbidden: You lack the required permission for this action.",
          [],
          ERROR_CODES.AUTH_016
        )
      );
    }

    next();
  };
};

module.exports = roleMiddleware;