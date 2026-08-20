const express = require("express");
const router = express.Router();

// 1. Import Controllers
const sessionController = require("../controllers/sessionController");

// 2. Import Security Middlewares
const authMiddleware = require("../middleware/authMiddleware");
const { sessionLimiter } = require("../middleware/rateLimitMiddleware");

// 3. Import Validation Middlewares
const validate = require("../middleware/validateMiddleware");
const sessionValidation = require("../validations/sessionValidation");

// ==========================================
// 🔥 GLOBAL MIDDLEWARE FOR THIS ROUTER
// ==========================================
// Every route below requires the user to be authenticated and is protected by the session rate limiter
router.use(authMiddleware);
router.use(sessionLimiter);


// ==========================================
// 🔥 STATIC ROUTES (Must come BEFORE dynamic /:sessionId routes)
// ==========================================

// GET /api/sessions -> Returns all active devices
router.get("/", sessionController.getActiveSessions);

// GET /api/sessions/current -> Returns info about the device currently making the request
router.get("/current", sessionController.getCurrentSession);

// GET /api/sessions/history -> Returns paginated history of past sessions
router.get("/history", sessionController.getSessionHistory);

// GET /api/sessions/statistics -> Returns analytics (mobile vs web count, total active)
router.get("/statistics", sessionController.getSessionStatistics);

// DELETE /api/sessions -> Panic Button: Logs out absolutely everywhere
router.delete("/", sessionController.revokeAllSessions);

// DELETE /api/sessions/others -> Logs out all devices EXCEPT the current one
router.delete("/others", sessionController.revokeOtherSessions);


// ==========================================
// 🔥 DYNAMIC ROUTES (Requires :sessionId parameter validation)
// ==========================================

// GET /api/sessions/:sessionId -> Get details of one specific device
router.get(
  "/:sessionId",
  validate(sessionValidation.revokeSessionSchema, "params"), // Validates that :sessionId is a Mongo ObjectId
  sessionController.getSessionById
);

// DELETE /api/sessions/:sessionId -> Remotely log out one specific device
router.delete(
  "/:sessionId",
  validate(sessionValidation.revokeSessionSchema, "params"),
  sessionController.revokeSession
);


// ==========================================
// 🚀 FUTURE PROOFING: PHASE 2 & 3
// ==========================================

// PATCH /api/sessions/:sessionId/name -> Rename a device (e.g. "Work PC")
// PATCH /api/sessions/:sessionId/name -> Rename a device (e.g. "Work PC")
router.patch(
  "/:sessionId/name",
  validate(sessionValidation.revokeSessionSchema, "params"),     // Validates the MongoDB ID in the URL
  validate(sessionValidation.updateSessionNameSchema, "body"),   // 🔥 NEW: Validates the text payload in the body
  sessionController.updateSessionName
);

// POST /api/sessions/:sessionId/trust -> Mark device as trusted (Bypass 2FA)
router.post(
  "/:sessionId/trust",
  validate(sessionValidation.revokeSessionSchema, "params"),
  sessionController.trustDevice
);

// DELETE /api/sessions/:sessionId/trust -> Remove trusted status
router.delete(
  "/:sessionId/trust",
  validate(sessionValidation.revokeSessionSchema, "params"),
  sessionController.untrustDevice
);

module.exports = router;