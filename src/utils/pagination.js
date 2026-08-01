const { APP_CONSTANTS } = require("../constants"); //[cite: 3]

const getPaginationOptions = (page = 1, limit = APP_CONSTANTS.PAGINATION.DEFAULT_LIMIT) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.max(parseInt(limit, 10) || APP_CONSTANTS.PAGINATION.DEFAULT_LIMIT, 1);
  const skip = (parsedPage - 1) * parsedLimit;

  return {
    page: parsedPage,
    limit: parsedLimit,
    skip
  };
};

module.exports = {
  getPaginationOptions
};