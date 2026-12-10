const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Queues, Sockets, and Constants
// (Notice: GroupRepository is removed. The Service layer handles DB updates!)
const { notificationQueue } = require("../queues/notificationQueue");
const { mediaQueue } = require("../queues/mediaQueue"); // 🔥 NEW: Imported mediaQueue for Cloudinary cleanup

// 🔥 NEW: Import the dedicated GroupEmitters (matches your MessageEmitters structure)
const GroupEmitters = require("../socket/utils/groupEmitters"); 

const { EVENT_CONSTANTS, JOBS, ROLES } = require("../constants");

/**
 * Registers all group-related event listeners to the global bus.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerGroupEvents = (eventBus) => {

  /**
   * ==========================================
   * 🔥 Phase 1: Core Group Operations
   * ==========================================
   */
  
  eventBus.onUnique(EVENT_CONSTANTS.GROUP.CREATED, async (payload) => {
    try {
      // payload expects: { groupId, groupData, creatorId }
      
      // 1. Real-time Socket.IO emission to invitees/members
      GroupEmitters.emitGroupCreated(payload.groupId, payload);

      // 2. Background Push Notifications (Notify users they were added to a new group)
      await notificationQueue.add(JOBS.PUSH_GROUP_INVITE, {
        groupId: payload.groupId,
        targetUsers: payload.groupData.members,
        senderId: payload.creatorId
      });

      logger.info(`✅ Group ${payload.groupId} creation processed (Sockets fired, Push queued)`);
    } catch (error) {
      logger.error(`❌ Error in GROUP.CREATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.UPDATED, (payload) => {
    // payload expects: { groupId, updateData, updatedBy, oldAvatarPublicId }
    GroupEmitters.emitGroupUpdated(payload.groupId, payload);

    // 🔥 FIX: Read directly from payload.oldAvatarPublicId
    if (payload.oldAvatarPublicId) {
      mediaQueue.add(JOBS.DELETE_GROUP_AVATAR, { publicId: payload.oldAvatarPublicId }).catch(err => {
        logger.error(`❌ Error queueing avatar deletion for updated group: ${err.message}`);
      });
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.DELETED, (payload) => {
    // payload expects: { groupId, deletedBy, groupData (optional) }
    GroupEmitters.emitGroupDeleted(payload.groupId, payload);

    // 🔥 NEW: Queue the deleted group's avatar for deletion
    if (payload.groupData && payload.groupData.avatarPublicId) {
      mediaQueue.add(JOBS.DELETE_GROUP_AVATAR, { publicId: payload.groupData.avatarPublicId }).catch(err => {
        logger.error(`❌ Error queueing avatar deletion for deleted group: ${err.message}`);
      });
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 2: Member & Role Management 
   * (Strictly matching teacher's naming)
   * ==========================================
   */

  // 🔥 CORRECTED: Matches teacher's exact 'MEMBER_ADDED'
  eventBus.onUnique(EVENT_CONSTANTS.GROUP.MEMBER_ADDED, async (payload) => {
    try {
      // payload expects: { groupId, addedUsersIds, addedBy }
      GroupEmitters.emitMemberAdded(payload.groupId, payload);

      // Push notification to the newly added users
      await notificationQueue.add(JOBS.PUSH_GROUP_INVITE, {
        groupId: payload.groupId,
        targetUsers: payload.addedUsersIds,
        senderId: payload.addedBy
      });
    } catch (error) {
      logger.error(`❌ Error queueing members added notification: ${error.message}`);
    }
  });

  // 🔥 CORRECTED: Matches teacher's exact 'MEMBER_REMOVED'
  // UPDATED to include the Push Notification queue addition
  eventBus.onUnique(EVENT_CONSTANTS.GROUP.MEMBER_REMOVED, async (payload) => {
    try {
      // payload expects: { groupId, removedUserId, removedBy }
      // Emit to the group that someone was kicked/removed
      GroupEmitters.emitMemberRemoved(payload.groupId, payload);
      
      // 🔥 NEW: Trigger the notification queue for removal
      await notificationQueue.add(JOBS.PUSH_GROUP_REMOVED || "push_group_removed", {
        groupId: payload.groupId,
        targetUserId: payload.removedUserId,
        senderId: payload.removedBy
      });
    } catch (error) {
      logger.error(`❌ Error queueing member removed notification: ${error.message}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.MEMBER_LEFT, (payload) => {
    // payload expects: { groupId, userId }
    // Distinguishes between being kicked vs leaving voluntarily
    GroupEmitters.emitMemberLeft(payload.groupId, payload);
  });

  // 🔥 ADDED: Matches teacher's exact 'OWNER_TRANSFERRED' requirement
  eventBus.onUnique(EVENT_CONSTANTS.GROUP.OWNER_TRANSFERRED, async (payload) => {
    try {
      // payload expects: { groupId, previousOwnerId, newOwnerId }
      GroupEmitters.emitOwnershipTransferred(payload.groupId, payload);

      // Notify the new owner of their status change
      await notificationQueue.add(JOBS.PUSH_GROUP_ROLE_CHANGE, {
        groupId: payload.groupId,
        targetUserId: payload.newOwnerId,
        newRole: ROLES.GROUP.CREATOR // Matches your new database structure logic
      });
    } catch (error) {
      logger.error(`❌ Error queueing owner transfer notification: ${error.message}`);
    }
  });

  // 🔥 ADDED: Matches teacher's exact 'ADMIN_PROMOTED' requirement
  eventBus.onUnique(EVENT_CONSTANTS.GROUP.ADMIN_PROMOTED, async (payload) => {
    try {
      // payload expects: { groupId, targetUserId, promotedBy }
      GroupEmitters.emitAdminPromoted(payload.groupId, payload);
      await notificationQueue.add(JOBS.PUSH_GROUP_ROLE_CHANGE, { ...payload, newRole: ROLES.GROUP.ADMIN });
    } catch (error) {
      logger.error(`❌ Error queueing admin promotion notification: ${error.message}`);
    }
  });

  // 🔥 ADDED: The logical counterpart to Admin Promoted
  eventBus.onUnique(EVENT_CONSTANTS.GROUP.ADMIN_DEMOTED, async (payload) => {
    try {
      // payload expects: { groupId, targetUserId, demotedBy }
      GroupEmitters.emitAdminDemoted(payload.groupId, payload);
      await notificationQueue.add(JOBS.PUSH_GROUP_ROLE_CHANGE, { ...payload, newRole: ROLES.GROUP.MEMBER });
    } catch (error) {
      logger.error(`❌ Error queueing admin demotion notification: ${error.message}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 3: Private Group Join Requests
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.JOIN_REQUEST_RECEIVED, async (payload) => {
    try {
      // payload expects: { groupId, userId, adminIds }
      GroupEmitters.emitJoinRequestReceived(payload.groupId, payload);

      // Push notification exclusively to group Admins/Creator
      await notificationQueue.add(JOBS.PUSH_GROUP_JOIN_REQUEST, {
        groupId: payload.groupId,
        requesterId: payload.userId,
        targetUsers: payload.adminIds
      });
    } catch (error) {
      logger.error(`❌ Error queueing join request notification: ${error.message}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.JOIN_REQUEST_APPROVED, async (payload) => {
    try {
      // payload expects: { groupId, userId, approvedBy }
      GroupEmitters.emitJoinRequestApproved(payload.groupId, payload);
      
      // Notify the user their request was accepted
      await notificationQueue.add(JOBS.PUSH_GROUP_REQUEST_APPROVED, payload);
    } catch (error) {
      logger.error(`❌ Error queueing request approval notification: ${error.message}`);
    }
  });
  
  eventBus.onUnique(EVENT_CONSTANTS.GROUP.JOIN_REQUEST_REJECTED, (payload) => {
    // payload expects: { groupId, userId, rejectedBy }
    // Usually, we only emit a socket event for rejection, no push notification to avoid spam
    GroupEmitters.emitJoinRequestRejected(payload.groupId, payload);
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.INVITE_GENERATED, (payload) => {
    logger.info(`🔗 Invite generated for group ${payload.groupId} (v${payload.inviteVersion})`);
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.INVITE_RESET, (payload) => {
    logger.info(`🔄 Invite reset for group ${payload.groupId} (v${payload.inviteVersion})`);
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.INVITE_REVOKED, (payload) => {
    logger.info(`🚫 Invite revoked for group ${payload.groupId} (v${payload.inviteVersion})`);
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.INVITE_EXPIRED, (payload) => {
    logger.info(`⌛ Expired invite attempted for group ${payload.groupId}`);
  });

  eventBus.onUnique(EVENT_CONSTANTS.GROUP.INVITE_JOIN_SUCCEEDED, (payload) => {
    logger.info(`✅ User ${payload.userId} joined group ${payload.groupId} via invite`);
  });

};

module.exports = registerGroupEvents;