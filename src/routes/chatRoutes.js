const express = require("express");
const router = express.Router();

// 🔥 Import the finalized Chat Controller
const ChatController = require("../controllers/chatController");

// 🔥 Import your standard Authentication & Validation Middlewares
const authMiddleware = require("../middleware/authMiddleware"); 
const validate = require("../middleware/validateMiddleware"); 
const chatValidation = require("../validations/chatValidation"); 

// 🔥 NEW: Import the rate limit dispatcher
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// ==========================================
// 🔥 GLOBAL MIDDLEWARE
// ==========================================
// All chat routes require the user to be strictly authenticated
router.use(authMiddleware);

// ==========================================
// 🔥 CHAT ROUTES
// ==========================================

// 1. Search Chats 
// ⚠️ ARCHITECTURE NOTE: This MUST be placed above `/:chatId` so Express 
// doesn't mistake the string "search" for a dynamic MongoDB ObjectId.
router.get( "/search", validate(chatValidation.chatListQuerySchema, "query"), ChatController.searchChats );

// 2. Base Routes
router.get("/", ChatController.getUserChats);            

// 🔥 Protected POST route
router.post( "/direct", rateLimitMiddleware("chat"), validate(chatValidation.createDirectChatSchema), ChatController.createDirectChat );        

// 3. Specific Chat Routes
router.get( "/:chatId", validate(chatValidation.chatIdParamSchema, "params"), ChatController.getChatById );       

// 🔥 Protected DELETE route
router.delete( "/:chatId", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.deleteChat );    

// ==========================================
// 4. 🔥 Chat Settings & Flags (Explicit Do/Undo Actions)
// ==========================================
router.patch( "/:chatId/pin", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.pinChat );
router.patch( "/:chatId/unpin", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.unpinChat );
router.patch( "/:chatId/mute", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.muteChat );
router.patch( "/:chatId/unmute", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.unmuteChat );
router.patch( "/:chatId/archive", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.archiveChat );
router.patch( "/:chatId/unarchive", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.unarchiveChat );
router.patch( "/:chatId/restore", rateLimitMiddleware("chat"), validate(chatValidation.chatIdParamSchema, "params"), ChatController.restoreChat );


module.exports = router;