const loggerConfig = require("../config/loggerConfig");

module.exports = {
  info: (msg, meta = {}) => loggerConfig.info(msg, meta),
  error: (msg, meta = {}) => loggerConfig.error(msg, meta),
  warn: (msg, meta = {}) => loggerConfig.warn(msg, meta),
  debug: (msg, meta = {}) => loggerConfig.debug(msg, meta),
};