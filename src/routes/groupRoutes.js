const express = require("express");
const router = express.Router();
const groupController = require("../controllers/groupController");

// Middlewares
const authMiddleware = require("../middleware/authMiddleware"); 
const validate = require("../middleware/validateMiddleware"); // The middleware that executes the validation
const groupValidation = require("../validations/groupValidation"); // Your Joi/Zod schemas
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// Require authentication for all group routes
router.use(authMiddleware);

// ==========================================
// Core Group Operations
// ==========================================
// 🔥 NEW: Fetch all groups for the logged-in user
router.get( "/", groupController.getUserGroups );
router.get( "/:groupId", validate(groupValidation.getGroupByIdSchema, "params"), groupController.getGroupById );

// 🔥 APPLIED: Mutations (Create, Update, Delete)
router.post( "/", rateLimitMiddleware("group"), validate(groupValidation.createGroupSchema), groupController.createGroup );
router.put( "/:groupId", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.updateGroupSchema), groupController.updateGroup );
router.patch( "/:groupId/settings", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.updateGroupSettingsSchema), groupController.updateGroupSettings );
router.delete( "/:groupId", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), groupController.deleteGroup );

// ==========================================
// Data Retrieval & Search
// ==========================================
router.get( "/:groupId/stats", validate(groupValidation.getGroupByIdSchema, "params"), groupController.getGroupStats );
router.get( "/:groupId/members/search", validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.searchQuerySchema, "query"), groupController.searchMembers );
router.get( "/:groupId/messages/search", validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.searchQuerySchema, "query"), groupController.searchGroupMessages );

// ==========================================
// E2EE Group Room Keys (Phase 4)
// ==========================================
router.get( "/:groupId/keys", validate(groupValidation.getGroupByIdSchema, "params"), groupController.getGroupKeys );
router.put( "/:groupId/keys", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.saveGroupKeysSchema), groupController.saveGroupKeys );

// ==========================================
// Member Management
// ==========================================
// 🔥 APPLIED: Member Mutations
router.post( "/:groupId/members", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.addMembersBodySchema), groupController.addMembers ); 
router.delete( "/:groupId/members/:userId", rateLimitMiddleware("group"), validate(groupValidation.groupAndUserParamSchema, "params"), groupController.removeMember );
router.post( "/:groupId/leave", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), groupController.leaveGroup );

// ==========================================
// Roles & Permissions
// ==========================================
// 🔥 APPLIED: Role Mutations
router.put( "/:groupId/admins/:userId/promote", rateLimitMiddleware("group"), validate(groupValidation.groupAndUserParamSchema, "params"), groupController.promoteAdmin );
router.put( "/:groupId/admins/:userId/demote", rateLimitMiddleware("group"), validate(groupValidation.groupAndUserParamSchema, "params"), groupController.demoteAdmin );
router.put( "/:groupId/transfer-ownership", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.transferOwnershipBodySchema), groupController.transferOwnership );

// ==========================================
// Invite System
// ==========================================
// 🔥 APPLIED: Invite System Mutations
router.post( "/:groupId/invite", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), validate(groupValidation.generateInviteBodySchema), groupController.generateInviteLink );
router.delete( "/:groupId/invite", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), groupController.revokeInviteLink );
router.get( "/invite/:inviteCode", rateLimitMiddleware("group"), validate(groupValidation.inviteCodeParamSchema, "params"), groupController.getInvitePreview );
router.post( "/invite/:inviteCode", rateLimitMiddleware("group"), validate(groupValidation.inviteCodeParamSchema, "params"), groupController.joinViaInvite ); 

// ==========================================
// Private Group Join Requests
// ==========================================
// 🔥 APPLIED: Join Request Mutations
// 🔥 UPDATED: Path perfectly matches your API list now (/request instead of /request-join)
router.post( "/:groupId/request", rateLimitMiddleware("group"), validate(groupValidation.getGroupByIdSchema, "params"), groupController.requestJoin );
router.put( "/:groupId/requests/:userId/approve", rateLimitMiddleware("group"), validate(groupValidation.groupAndUserParamSchema, "params"), groupController.approveRequest );
router.put( "/:groupId/requests/:userId/reject", rateLimitMiddleware("group"), validate(groupValidation.groupAndUserParamSchema, "params"), groupController.rejectRequest );

module.exports = router;