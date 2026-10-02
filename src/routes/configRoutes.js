const express = require("express");
const router = express.Router();
const configController = require("../controllers/configController");
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// Protected by public/health rate limiter and mapped to /client
router.get("/client", rateLimitMiddleware("health"), configController.getAppConfig);

module.exports = router;