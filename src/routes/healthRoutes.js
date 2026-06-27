const express = require("express");
const router = express.Router();
const { checkStatus } = require("../controllers/healthController");

// Route: GET /health
router.get("/", checkStatus);

module.exports = router;