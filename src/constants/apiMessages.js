/**
 * Standardized API Response Messages
 */
const API_MESSAGES = Object.freeze({
  SUCCESS: "Request successful.",
  CREATED: "Resource created successfully.",
  UPDATED: "Resource updated successfully.",
  DELETED: "Resource deleted successfully.",
  
  // Auth Messages
  LOGIN_SUCCESS: "Logged in successfully.",
  LOGOUT_SUCCESS: "Logged out successfully.",
  TOKEN_REFRESHED: "Token refreshed successfully.",
  UNAUTHORIZED: "Unauthorized access. Please log in.",
  FORBIDDEN: "You do not have permission to perform this action.",
  INVALID_CREDENTIALS: "Invalid email or password.",
  
  // General Errors
  SERVER_ERROR: "An internal server error occurred.",
  VALIDATION_ERROR: "Validation failed. Please check your inputs.",
  NOT_FOUND: "The requested resource was not found.",
  ROUTE_NOT_FOUND: "API route does not exist.",
});

module.exports = API_MESSAGES;