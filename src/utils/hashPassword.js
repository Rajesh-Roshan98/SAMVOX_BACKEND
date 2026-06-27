const bcrypt = require("bcryptjs");

/**
 * Utility to hash a password with a specified salt round limit.
 */
const hashPassword = async (plainPassword, saltRounds = 12) => {
  const salt = await bcrypt.genSalt(saltRounds);
  return await bcrypt.hash(plainPassword, salt);
};

module.exports = hashPassword;