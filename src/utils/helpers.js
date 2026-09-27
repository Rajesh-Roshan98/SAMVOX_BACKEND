const crypto = require("crypto");
const { APP_CONSTANTS } = require("../constants");

const Helpers = {
  /**
   * Generates a cryptographically secure numeric OTP string with a non-zero leading digit.
   * Enforces safe bounds (4 to 10 digits), defaulting to APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH (6).
   *
   * @param {number} [length=APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH] - Desired digit length
   * @returns {string} Numeric OTP string in range [10^(length-1), 10^length - 1]
   */
  generateNumericOTP: (length = APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH) => {
    const safeLength =
      Number.isInteger(length) && length >= 4 && length <= 10
        ? length
        : APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH;

    const min = Math.pow(10, safeLength - 1);
    const max = Math.pow(10, safeLength);

    return crypto.randomInt(min, max).toString();
  },

  /**
   * Capitalizes the first letter of a string.
   *
   * @param {string} str - Target string
   * @returns {string} Capitalized string, or empty string if input is invalid
   */
  capitalize: (str) => {
    if (!str || typeof str !== "string") return "";
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }
};

module.exports = Helpers;