const express = require("express");
const router = express.Router();

// ==========================================
// 1. Import Domain Routes
// ==========================================
const authRoutes = require("./authRoutes");
const userRoutes = require("./userRoutes");
const profileRoutes = require("./profileRoutes");
const chatRoutes = require("./chatRoutes");
const groupRoutes = require("./groupRoutes");

// 🚀 Pre-configured imports for your other files (Uncomment when ready to use!)
// const messageRoutes = require("./messageRoutes");
// const notificationRoutes = require("./notificationRoutes");
// const sessionRoutes = require("./sessionRoutes");
// const settingsRoutes = require("./settingsRoutes");
// const uploadRoutes = require("./uploadRoutes");

// ==========================================
// 2. Mount Routes to Paths
// ==========================================
// Note: Because app.js uses app.use("/api", apiRoutes), 
// all routes below automatically start with "/api"

// router.use("/auth", authRoutes);       // Resolves to: /api/auth
// router.use("/users", userRoutes);      // Resolves to: /api/users
router.use("/profile", profileRoutes); // Resolves to: /api/profile
// router.use("/chats", chatRoutes);      // Resolves to: /api/chats
// router.use("/groups", groupRoutes);    // Resolves to: /api/groups

// 🚀 Pre-configured mount points for your other files (Uncomment when ready to use!)
// router.use("/messages", messageRoutes);
// router.use("/notifications", notificationRoutes);
// router.use("/sessions", sessionRoutes);
// router.use("/settings", settingsRoutes);
// router.use("/uploads", uploadRoutes);

module.exports = router;