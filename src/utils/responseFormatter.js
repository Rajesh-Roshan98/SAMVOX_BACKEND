// Wrapper to instantly return our ApiResponse class format
const ApiResponse = require("./ApiResponse");

const responseFormatter = (res, statusCode, data, message) => {
  return res.status(statusCode).json(new ApiResponse(statusCode, data, message));
};

module.exports = responseFormatter;