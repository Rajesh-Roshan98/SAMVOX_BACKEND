const express = require("express");
const { submitContactInquiry } = require("../controllers/contactController");
const { validateContactSubmission } = require("../validations/contactValidation");
const { contactLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.post("/", contactLimiter, validateContactSubmission, submitContactInquiry);

module.exports = router;