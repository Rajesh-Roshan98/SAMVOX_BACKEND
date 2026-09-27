const express = require("express");
const router = express.Router();

// Import the focused profile controller methods
const profileController = require("../controllers/profileController");

// Import your authentication middleware
const authMiddleware = require("../middleware/authMiddleware");
const profileValidation = require("../validations/profileValidation");
const validate = require("../middleware/validateMiddleware");
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// ==========================================
// Private Identity Routes (Require Login)
// ==========================================
router.use(authMiddleware);

// GET /api/v1/profile/me
router.get("/me", profileController.getMyProfile);

// PATCH /api/v1/profile/update
// 🔥 The 'validate' middleware intercepts bad data before 'updateProfile' runs
router.patch("/update", rateLimitMiddleware("profile"), validate(profileValidation.updateProfileSchema), profileController.updateProfile);

// DELETE /api/v1/profile/avatar
router.delete("/avatar", rateLimitMiddleware("profile"), profileController.deleteAvatar);


// ==========================================
// Dynamic/Public Identity Routes
// ==========================================
// CRITICAL ARCHITECTURE RULE: Dynamic parameter routes (/:username) 
// must ALWAYS be placed at the bottom of the file. Otherwise, Express 
// will think requests to "/me" or "/update" are actually usernames.

// GET /api/v1/profile/:username
// Note: If you want anyone on the internet to view a profile without logging in, 
// simply remove the 'authMiddleware' from this specific route.

router.get(
  "/:username",  
  validate(profileValidation.getUserProfileParamSchema, "params"), // 🔥 ADDED: Param validation
  profileController.getUserProfile
);


module.exports = router;