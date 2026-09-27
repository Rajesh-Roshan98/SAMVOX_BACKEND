const express = require("express");
const router = express.Router();
const { checkStatus } = require("../controllers/healthController");
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// Route: GET /health
// 🔥 APPLIED: Protects the unauthenticated route from ping flooding
router.get("/", rateLimitMiddleware("health"), checkStatus);

module.exports = router;