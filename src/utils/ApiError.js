const { API_MESSAGES } = require("../constants");

/**
 * Custom Error class for handling API failures consistently.
 * @extends Error
 */
class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP status code (e.g., 400, 404, 500)
   * @param {string} [message="Something went wrong"] - Human-readable error message
   * @param {Array} [errors=[]] - Array of specific validation errors or details
   * @param {string} [errorCode=null] - 🔥 NEW: Internal app code (e.g., 'AUTH_001')
   * @param {string} [stack=""] - Optional custom stack trace
   */
  constructor(
    statusCode,
    message = API_MESSAGES.DEFAULT_ERROR,
    errors = [],
    errorCode = null, // 🔥 Added here
    stack = ""
  ) {
    super(message);
    this.statusCode = statusCode;
    this.data = null;
    this.success = false;
    this.errors = errors;
    this.errorCode = errorCode; // 🔥 Attached to the response object

    if (stack) {
      this.stack = stack;
    } else {
      // Prevents this constructor from polluting the stack trace
      Error.captureStackTrace(this, this.constructor);
    }
  }
}

module.exports = ApiError;