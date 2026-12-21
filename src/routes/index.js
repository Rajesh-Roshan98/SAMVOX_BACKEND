const express = require("express");
const router = express.Router();

// 🔥 NEW: Import your enterprise maintenance factory
const requireMaintenanceCheck = require("../middleware/maintenanceMiddleware");

// ==========================================
// 1. Import Domain Routes
// ==========================================
const configRoutes = require("./configRoutes");
const authRoutes = require("./authRoutes");
const userRoutes = require("./userRoutes");
const profileRoutes = require("./profileRoutes");
const chatRoutes = require("./chatRoutes");
const groupRoutes = require("./groupRoutes");
const uploadRoutes = require("./uploadRoutes");
const messageRoutes = require("./messageRoutes");
const notificationRoutes = require("./notificationRoutes");
const sessionRoutes = require("./sessionRoutes");
const settingsRoutes = require("./settingsRoutes");
const contactRoutes = require("./contactRoutes");

// ==========================================
// 2. Mount Routes to Paths & Apply Feature Toggles
// ==========================================
// Note: Because app.js uses app.use("/api/v1", v1Routes),
// all routes below automatically start with "/api/v1"

router.use("/config", configRoutes);
router.use("/auth", requireMaintenanceCheck('auth'), authRoutes);
router.use("/users", requireMaintenanceCheck('users'), userRoutes);
router.use("/profile", requireMaintenanceCheck("profile"), profileRoutes);
router.use("/chats", requireMaintenanceCheck("chats"), chatRoutes);
router.use("/groups", requireMaintenanceCheck("groups"), groupRoutes);
router.use("/messages", requireMaintenanceCheck("messages"), messageRoutes);
router.use("/notifications", requireMaintenanceCheck('notifications'), notificationRoutes);
router.use("/sessions", requireMaintenanceCheck('sessions'), sessionRoutes);
router.use("/settings", requireMaintenanceCheck('settings'), settingsRoutes);
router.use("/uploads", requireMaintenanceCheck("uploads"), uploadRoutes);
router.use("/contacts", requireMaintenanceCheck("contacts"), contactRoutes);

module.exports = router;
