const bcrypt = require("bcryptjs");
const { APP_CONSTANTS } = require("../constants"); //[cite: 3]
const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(APP_CONSTANTS.AUTH.SALT_ROUNDS);
  return await bcrypt.hash(password, salt);
};

const comparePassword = async (enteredPassword, hashedPassword) => {
  return await bcrypt.compare(enteredPassword, hashedPassword);
};

module.exports = {
  hashPassword,
  comparePassword
};