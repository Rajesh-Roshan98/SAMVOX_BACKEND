const express = require("express");
const router = express.Router();

// 🔥 NEW: Import your enterprise maintenance factory
const requireMaintenanceCheck = require("../middleware/maintenanceMiddleware");

// ==========================================
// 1. Import Domain Routes
// ==========================================
const authRoutes = require("./authRoutes");
const userRoutes = require("./userRoutes");
const profileRoutes = require("./profileRoutes");
const chatRoutes = require("./chatRoutes");
const groupRoutes = require("./groupRoutes");
const uploadRoutes = require("./uploadRoutes");

// 🚀 Pre-configured imports for your other files
// const messageRoutes = require("./messageRoutes");
// const notificationRoutes = require("./notificationRoutes");
// const sessionRoutes = require("./sessionRoutes");
// const settingsRoutes = require("./settingsRoutes");


// ==========================================
// 2. Mount Routes to Paths & Apply Feature Toggles
// ==========================================
// Note: Because app.js uses app.use("/api", apiRoutes), 
// all routes below automatically start with "/api/v1" (or /api)

// router.use("/auth", requireMaintenanceCheck('auth'), authRoutes);      
// router.use("/users", requireMaintenanceCheck('users'), userRoutes);      

// 🔥 UPDATED: Injected the 'profile' scalpel check
router.use("/profile", requireMaintenanceCheck('profile'), profileRoutes); 

// router.use("/chats", requireMaintenanceCheck('chat'), chatRoutes);      
// router.use("/groups", requireMaintenanceCheck('groups'), groupRoutes);    

// 🚀 Pre-configured mount points
// router.use("/messages", requireMaintenanceCheck('messages'), messageRoutes);
// router.use("/notifications", requireMaintenanceCheck('notifications'), notificationRoutes);
// router.use("/sessions", requireMaintenanceCheck('sessions'), sessionRoutes);
// router.use("/settings", requireMaintenanceCheck('settings'), settingsRoutes);

// 🔥 UPDATED: Injected the 'uploads' scalpel check
router.use("/uploads", requireMaintenanceCheck('uploads'), uploadRoutes);

module.exports = router;