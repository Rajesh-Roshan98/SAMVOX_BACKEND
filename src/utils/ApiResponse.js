const { API_MESSAGES } = require("../constants");

/**
 * Custom Response class for handling API successes consistently.
 */
class ApiResponse {
  /**
   * @param {number} statusCode - HTTP status code (e.g., 200, 201)
   * @param {any} data - The payload to send to the client (object, array, null)
   * @param {string} [message=API_MESSAGES.DEFAULT_SUCCESS] - Human-readable success message
   */
  constructor(statusCode, data, message = API_MESSAGES.DEFAULT_SUCCESS) {
    this.statusCode = statusCode;
    this.data = data;
    this.message = message;
    // Automatically sets success to true for 2xx/3xx, and false for 4xx/5xx
    this.success = statusCode < 400;
  }
}

module.exports = ApiResponse;