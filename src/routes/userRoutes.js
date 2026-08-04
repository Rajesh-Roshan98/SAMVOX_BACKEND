const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");

// Middlewares
const authMiddleware = require("../middleware/authMiddleware"); 
const { userLimiter } = require("../middleware/rateLimitMiddleware");
const validate = require("../middleware/validateMiddleware"); // Unified validation middleware
const userValidation = require("../validations/userValidation");

// ==========================================
// 🔒 Global Route Protection
// All routes below this line require a valid JWT token
// ==========================================
router.use(authMiddleware);
router.use(userLimiter);

// ==========================================
// 🔥 1. STATIC ROUTES (Must come BEFORE /:id)
// ==========================================

// @route   GET /api/v1/users/search
// @desc    Search for users by name or username
router.get(
  "/search",
  validate(userValidation.searchUsersSchema, "query"),
  userController.searchUsers
);

// @route   GET /api/v1/users/recent-contacts
// @desc    Get paginated recent contacts
router.get(
  "/recent-contacts",
  validate(userValidation.paginationSchema, "query"),
  userController.getRecentContacts
);

// @route   GET /api/v1/users/suggestions
// @desc    Get paginated user suggestions
router.get(
  "/suggestions",
  validate(userValidation.paginationSchema, "query"),
  userController.getSuggestedUsers
);

// @route   PATCH /api/v1/users/presence
// @desc    Update custom status message or presence (online, away, busy)
router.patch(
  "/presence",
  validate(userValidation.updatePresenceSchema), // Defaults to checking req.body
  userController.updatePresence
);

// @route   DELETE /api/v1/users/
// @desc    Soft-delete the authenticated user's account
router.delete(
  "/",
  userController.deleteAccount
);

// ==========================================
// 🔥 2. DYNAMIC ROUTES (/:id)
// ==========================================

// @route   GET /api/v1/users/:id
// @desc    Get another user's sanitized public profile
router.get(
  "/:id",
  validate(userValidation.userIdParamSchema, "params"),
  userController.getPublicProfile
);

// @route   GET /api/v1/users/:id/presence
// @desc    Check a specific user's real-time presence
router.get(
  "/:id/presence",
  validate(userValidation.userIdParamSchema, "params"),
  userController.getUserPresence
);

// @route   GET /api/v1/users/:id/mutual-groups
// @desc    Get mutual groups shared with another user
router.get(
  "/:id/mutual-groups",
  validate(userValidation.userIdParamSchema, "params"),
  userController.getMutualGroups
);

// ==========================================
// 🔥 3. RELATIONSHIP & SAFETY ROUTES
// ==========================================

// @route   POST /api/v1/users/:id/block
// @desc    Block a user
router.post(
  "/:id/block",
  validate(userValidation.blockUserSchema, "params"),
  userController.blockUser
);

// @route   DELETE /api/v1/users/:id/block
// @desc    Unblock a user
router.delete(
  "/:id/block",
  validate(userValidation.userIdParamSchema, "params"),
  userController.unblockUser
);

// @route   POST /api/v1/users/:id/mute
// @desc    Mute a user
router.post(
  "/:id/mute",
  validate(userValidation.muteUserSchema, "params"),
  userController.muteUser
);

// @route   DELETE /api/v1/users/:id/mute
// @desc    Unmute a user
router.delete(
  "/:id/mute",
  validate(userValidation.userIdParamSchema, "params"),
  userController.unmuteUser
);

// @route   POST /api/v1/users/:id/report
// @desc    Report a user for moderation
router.post(
  "/:id/report",
  validate(userValidation.userIdParamSchema, "params"),
  userController.reportUser
);

module.exports = router;