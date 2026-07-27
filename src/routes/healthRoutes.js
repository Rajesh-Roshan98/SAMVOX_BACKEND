const express = require("express");
const router = express.Router();
const { checkStatus } = require("../controllers/healthController");
const { healthLimiter } = require("../middleware/rateLimitMiddleware");

// Route: GET /health
// 🔥 APPLIED: Protects the unauthenticated route from ping flooding
router.get("/", healthLimiter, checkStatus);

module.exports = router;