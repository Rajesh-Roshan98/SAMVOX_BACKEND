const { APP_CONSTANTS } = require("../constants"); //[cite: 3]

const Helpers = {
  /**
   * Generates a random numeric OTP string.
   */
  generateNumericOTP: (length = APP_CONSTANTS.AUTH.OTP_DEFAULT_LENGTH) => {
    let otp = "";
    for (let i = 0; i < length; i++) {
      otp += Math.floor(Math.random() * 10).toString();
    }
    return otp;
  },

  /**
   * Capitalizes the first letter of a string.
   */
  capitalize: (str) => {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
  }
};

module.exports = Helpers;