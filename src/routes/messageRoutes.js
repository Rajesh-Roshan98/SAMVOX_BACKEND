const express = require("express");
const router = express.Router();

// Controllers & Middlewares
const messageController = require("../controllers/messageController");
const authMiddleware = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateMiddleware");
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// Validations
const messageValidation = require("../validations/messageValidation");

// ==========================================
// 🔥 GLOBAL MIDDLEWARE: Secure all routes
// ==========================================
// Every single route in this file requires a valid logged-in user
router.use(authMiddleware);

// ==========================================
// 🔥 PHASE 2 & 3: Search (Must be placed BEFORE /:messageId routes)
// ==========================================
// GET /api/v1/messages/search?query=hello&targetId=123
router.get(
  "/search",
  validateRequest(messageValidation.searchMessageSchema, "query"),
  messageController.searchMessages
);

// ==========================================
// 🔥 PHASE 1: Core Messaging Routes
// ==========================================

// Send a new message
// POST /api/v1/messages
router.post(
  "/",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.sendMessageSchema),
  messageController.sendMessage
);

// Get paginated messages for a specific chat or group
// GET /api/v1/messages/target/:targetId?page=1&limit=50
router.get(
  "/target/:targetId",
  validateRequest(messageValidation.targetIdParamSchema, "params"),
  validateRequest(messageValidation.getMessagesQuerySchema, "query"),
  messageController.getMessages
);

// Get a single specific message
// GET /api/v1/messages/:messageId
router.get(
  "/:messageId",
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  messageController.getMessageById
);

// Edit an existing message
// PATCH /api/v1/messages/:messageId/edit
router.patch(
  "/:messageId/edit",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  validateRequest(messageValidation.editMessageSchema),
  messageController.editMessage
);

// Soft Delete a message (For me or for everyone)
// DELETE /api/v1/messages/:messageId
router.delete(
  "/:messageId",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  validateRequest(messageValidation.deleteMessageSchema),
  messageController.deleteMessage
);

// Mark a specific message as seen
// PATCH /api/v1/messages/:messageId/seen
router.patch(
  "/:messageId/seen",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  messageController.markSeen
);

// ==========================================
// 🔥 PHASE 2: Interactions & Reactions
// ==========================================

// Add a reaction to a message
// POST /api/v1/messages/:messageId/react
router.post(
  "/:messageId/react",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  validateRequest(messageValidation.reactionSchema),
  messageController.reactToMessage
);

// Remove a specific reaction from a message
// DELETE /api/v1/messages/:messageId/react
router.delete(
  "/:messageId/react",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  validateRequest(messageValidation.removeReactionSchema),
  messageController.removeReaction
);

// Pin or unpin a message
// PATCH /api/v1/messages/:messageId/pin
router.patch(
  "/:messageId/pin",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  validateRequest(messageValidation.pinMessageSchema),
  messageController.pinMessage
);

// Star or unstar a message (Favorites)
// PATCH /api/v1/messages/:messageId/star
router.patch(
  "/:messageId/star",
  rateLimitMiddleware("message"),
  validateRequest(messageValidation.messageIdParamSchema, "params"),
  validateRequest(messageValidation.starMessageSchema),
  messageController.starMessage
);

module.exports = router;