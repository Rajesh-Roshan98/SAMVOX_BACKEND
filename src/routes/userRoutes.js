const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");

// Middlewares
const authMiddleware = require("../middleware/authMiddleware"); 
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");
const validate = require("../middleware/validateMiddleware"); // Unified validation middleware
const userValidation = require("../validations/userValidation");

// ==========================================
// 🔒 Global Route Protection
// All routes below this line require a valid JWT token
// ==========================================
router.use(authMiddleware);
router.use(rateLimitMiddleware("user"));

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

// @route   GET /api/v1/users/contacts
// @desc    Get paginated saved contacts
router.get(
  "/contacts",
  validate(userValidation.paginationSchema, "query"),
  userController.getContacts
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

// ==========================================
// E2EE KEY MANAGEMENT ROUTES (Phase 1)
// ==========================================

// @route   PUT /api/v1/users/me/keys
// @desc    Publish/update authenticated user's ECDH P-256 SPKI public key
router.put(
  "/me/keys",
  validate(userValidation.publishPublicKeySchema),
  userController.publishPublicKey
);

// @route   PUT /api/v1/users/me/key-backup
// @desc    Store passphrase-encrypted private key backup blob
router.put(
  "/me/key-backup",
  validate(userValidation.keyBackupSchema),
  userController.saveKeyBackup
);

// @route   GET /api/v1/users/me/key-backup
// @desc    Fetch authenticated user's encrypted private key backup blob
router.get(
  "/me/key-backup",
  userController.getKeyBackup
);

// @route   GET /api/v1/users/:id/public-key
// @desc    Fetch another user's public key for ECDH shared-secret derivation
router.get(
  "/:id/public-key",
  validate(userValidation.userIdParamSchema, "params"),
  userController.getPublicKey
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
  validate(userValidation.paginationSchema, "query"),
  userController.getMutualGroups
);

// ==========================================
// 🔥 3. RELATIONSHIP & SAFETY ROUTES
// ==========================================

// @route   POST /api/v1/users/:id/contact
// @desc    Save a user to contacts
router.post(
  "/:id/contact",
  validate(userValidation.userIdParamSchema, "params"),
  userController.addContact
);

// @route   DELETE /api/v1/users/:id/contact
// @desc    Remove a user from contacts
router.delete(
  "/:id/contact",
  validate(userValidation.userIdParamSchema, "params"),
  userController.removeContact
);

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
  validate(userValidation.reportUserSchema),
  userController.reportUser
);

module.exports = router;