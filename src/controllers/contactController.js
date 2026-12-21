const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const ContactService = require("../services/contactService");
const { STATUS_CODES } = require("../constants");

const submitContactInquiry = asyncHandler(async (req, res) => {
  const requestMetadata = {
    clientIp:
      req.clientIp ||
      req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
      req.ip ||
      "",
    userAgent: req.headers["user-agent"] || "",
  };

  const result = await ContactService.submitInquiry(req.body, requestMetadata);

  return res
    .status(STATUS_CODES.CREATED)
    .json(new ApiResponse(STATUS_CODES.CREATED, result, result.message));
});

module.exports = {
  submitContactInquiry,
};