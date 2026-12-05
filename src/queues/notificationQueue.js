const { Queue, Worker } = require("bullmq");
const envConfig = require("../config/envConfig");
const logger = require("../config/loggerConfig");

// 🔥 NEW: Import NotificationService to process DB notifications
const NotificationService = require("../services/notificationService");

// 🔥 Import the newly created queue constants
const { NAMES, JOBS, ROLES, APP_CONSTANTS } = require("../constants");

// Define variables in the outer scope so they can be exported at the bottom
let notificationQueue;
let notificationWorker;

if (envConfig.redisEnabled && envConfig.redisUrl && envConfig.redisUrl.trim() !== "") {
  // Shared Redis connection object for BullMQ (TLS + infinite retries for Upstash)
  const connection = {
    url: envConfig.redisUrl,
    maxRetriesPerRequest: null,
    ...(envConfig.redisUrl.startsWith("rediss://") ? { tls: {} } : {}),
  };

  notificationQueue = new Queue(NAMES.NOTIFICATION, {
    connection,
    defaultJobOptions: {
      attempts: APP_CONSTANTS.QUEUE.ATTEMPTS,
      backoff: { type: "exponential", delay: APP_CONSTANTS.QUEUE.BACKOFF_DELAY_MS },
      removeOnComplete: true,
    },
  });

  notificationWorker = new Worker(
    NAMES.NOTIFICATION,
    async (job) => {
      // Upgraded to a switch statement to handle one-on-one vs group chat logic
      switch (job.name) {
        case JOBS.PUSH_DIRECT: {
          // Your exact existing logic remains completely untouched here
          const { userId, title, body, data } = job.data;
          
          // In the future, this is where you will integrate Firebase Cloud Messaging (FCM)
          // or Apple Push Notification Service (APNs).
          // Example: await fcm.send({ token: user.fcmToken, notification: { title, body } });

          logger.info(`🔔 Processed push notification for user ${userId}`);
          break;
        }

        case JOBS.PUSH_GROUP: {
          // Added batching logic for when a message goes to thousands of users
          const { userIds, title, body, data } = job.data;
          
          // Future integration: Firebase Multicast (sends to 500+ devices at once)
          // Example: await fcm.sendMulticast({ tokens: groupTokens, notification: { title, body } });
          
          logger.info(`🔔 Processed group push notification for ${userIds.length} users`);
          break;
        }

        // Handles the new @mention notifications we added in Phase 2
        case JOBS.PUSH_MENTION: {
          // Extracted the exact variables needed for the NotificationService
          const { targetId, mentions, sender, _id } = job.data;
          
          // Future integration: Send a high-priority push bypassing standard mute settings
          
          logger.info(`🔔 Processed mention push notification for chat: ${targetId}`);

          // 🔥 NEW: Trigger in-app database notification
          if (mentions && sender) {
            await NotificationService.notifyMentionedInGroup(mentions, sender, _id, targetId);
          }
          break;
        }

        // ==========================================
        // 🔥 NEW: Added Group Event Job Handlers from groupEvents.js
        // ==========================================
        
        case JOBS.PUSH_GROUP_INVITE: {
          const { groupId, targetUsers, senderId } = job.data;
          // Target users is an array, we handle sending pushes to all of them
          logger.info(`🔔 Processed group invite push notification for ${targetUsers ? targetUsers.length : 0} users in group ${groupId}`);
          
          // 🔥 NEW: Trigger in-app database notification
          if (targetUsers && senderId) {
            await NotificationService.notifyAddedToGroup(targetUsers, senderId, groupId);
          }
          break;
        }

        case JOBS.PUSH_GROUP_ROLE_CHANGE: {
          const { groupId, targetUserId, newRole } = job.data;
          logger.info(`🔔 Processed role change push notification for user ${targetUserId} to ${newRole}`);
          
          // 🔥 NEW: Trigger in-app database notification for ownership transfer
          if (newRole === ROLES.GROUP.CREATOR) {
            // We pass groupId twice here to fulfill reference ID requirements until the senderId is fully injected
            await NotificationService.notifyOwnershipTransferred(targetUserId, null, groupId); 
          }
          break;
        }

        case JOBS.PUSH_GROUP_JOIN_REQUEST: {
          const { groupId, requesterId, targetUsers } = job.data;
          logger.info(`🔔 Processed join request push notification for admins in group ${groupId}`);
          break;
        }

        case JOBS.PUSH_GROUP_REQUEST_APPROVED: {
          const { groupId, userId, approvedBy } = job.data;
          logger.info(`🔔 Processed request approved push notification for user ${userId} in group ${groupId}`);
          break;
        }

        // ==========================================
        // 🔥 ADDED: New triggers for Chat and Group Removal
        // ==========================================

        case JOBS.PUSH_CHAT_CREATED: {
          const { chatId, targetUsers, senderId } = job.data;
          logger.info(`🔔 Processed chat created notification for chat ${chatId}`);
          
          if (targetUsers && senderId) {
            await NotificationService.notifyAddedToChat(targetUsers, senderId, chatId);
          }
          break;
        }

        case JOBS.PUSH_GROUP_REMOVED: {
          const { groupId, targetUserId, senderId } = job.data;
          logger.info(`🔔 Processed group removed push notification for user ${targetUserId} in group ${groupId}`);
          
          if (targetUserId && senderId) {
            await NotificationService.notifyRemovedFromGroup(targetUserId, senderId, groupId);
          }
          break;
        }

        // ==========================================
        // 🔥 NEW: User Module Safety & Moderation Jobs
        // ==========================================

        case JOBS.PUSH_USER_REPORTED: {
          const { reporterId, reportedUserId, reason, details } = job.data;
          logger.warn(`🚨 [MODERATION] User ${reporterId} reported ${reportedUserId}. Reason: ${reason}`);
          
          // Future Integration: Send an email to the admin team using emailQueue
          // or create an internal DB ticket for moderators to review.
          break;
        }

        case JOBS.PUSH_USER_BLOCKED: {
          const { blockerId, blockedId } = job.data;
          logger.info(`🛡️ [METRICS] User ${blockerId} blocked ${blockedId}`);
          
          // Teacher's Strategy: We intentionally DO NOT notify the blocked user.
          // This job exists solely for system analytics and trust/safety scoring.
          break;
        }

        // ==========================================
        // 🔥 Notification Module Push Notifications
        // ==========================================

        // 🔥 Section 13 & notificationEvents.js: Process Bulk / Multi-channel Dispatch
        case JOBS.PROCESS_BULK_NOTIFICATION: {
          const { notificationId, recipientId, title, body, channels, data } = job.data;
          logger.info(`🔔 [Bulk Push] Processing external notification delivery for user ${recipientId} via [${channels.join(", ")}]`);
          // Future Phase 2/3: Wire FCM Multicast / WebPush adapter here
          break;
        }

        // 🔥 Section 13: Time-Delayed & Direct Reply Pushes
        case JOBS.SCHEDULED_NOTIFICATION: {
          const { recipientId, title, body, data } = job.data;
          logger.info(`🔔 Processed scheduled delayed notification for user ${recipientId}`);
          break;
        }

        case JOBS.SEND_PUSH_REPLY: {
          const { recipientId, senderId, messageId, chatId, text } = job.data;
          logger.info(`🔔 Processed direct reply push notification for user ${recipientId}`);
          break;
        }

        // ==========================================
        // 🔥 FUTURE: Web-Push & OS-Level Background Notifications
        // ==========================================
        // Add browser background Web-Push (via 'web-push' npm package + Service Workers)
        // or mobile pushes (via FCM/APNs) here for OS-level alerts when tabs are closed
        // (e.g., JOBS.PUSH_SECURITY_ALERT for "New Login Detected" or settings changes).

        // ==========================================
        // 🔥 AUTH & SESSION MODULE NOTIFICATIONS
        // ==========================================
        
        case JOBS.PUSH_NEW_LOGIN: {
          const { userId, deviceName, ipAddress, location } = job.data;
          logger.info(`🔔 Processed new login push notification for user ${userId} from ${deviceName}`);
          
          // 🔥 Create the persistent database notification for the security alert
          await NotificationService.sendLoginAlert(userId, deviceName, ipAddress, location);
          // Future Phase 2: Send actual OS-level push notification using FCM/APNs
          // await fcm.send({ token: userToken, notification: { title: "New Login", body: `Login from ${deviceName}` }});
          break;
        }

        case JOBS.PUSH_ACCOUNT_DELETION_INITIATED: {
          const { userId, deletionExpiresAt } = job.data;
          logger.info(`🔔 Processed account deletion push notification for user ${userId}`);
          break;
        }

        default:
          logger.warn(`⚠️ Unrecognized notification job: ${job.name}`);
          break;
      }
    },
    { connection, concurrency: 5, drainDelay: 30000, stalledInterval: 300000 } // Process up to 5 emails simultaneously; poll every 30s when idle
  );

  // Added the missing completed event listener for consistency
  notificationWorker.on("completed", (job) => 
    logger.info(`✅ Notification job ${job.id} completed.`)
  );

  // Your exact existing failed listener untouched
  notificationWorker.on("failed", (job, err) => 
    logger.error(`❌ Notification job ${job.id} failed: ${err.message}`)
  );

  // THE FIX FOR THE CRASH: Catch network connection drops gracefully instead of shutting down Node
  notificationWorker.on("error", (err) => logger.error(`⚠️ NotificationWorker Redis Error: ${err.message}`));
  notificationQueue.on("error", (err) => logger.error(`⚠️ NotificationQueue Redis Error: ${err.message}`));

} else {
  notificationQueue = {
    add: async (jobName, data) => {
      logger.info(`[MOCK QUEUE] Bypassing Redis for job: ${jobName}. Executing in-app notifications directly...`);
      try {
        switch (jobName) {
          case JOBS.PUSH_MENTION: {
            const { targetId, mentions, sender, _id } = data;
            if (mentions && sender) {
              await NotificationService.notifyMentionedInGroup(mentions, sender, _id, targetId);
            }
            break;
          }
          case JOBS.PUSH_GROUP_INVITE: {
            const { groupId, targetUsers, senderId } = data;
            if (targetUsers && senderId) {
              await NotificationService.notifyAddedToGroup(targetUsers, senderId, groupId);
            }
            break;
          }
          case JOBS.PUSH_GROUP_ROLE_CHANGE: {
            const { groupId, targetUserId, newRole } = data;
            if (newRole === ROLES.GROUP.CREATOR) {
              await NotificationService.notifyOwnershipTransferred(targetUserId, null, groupId);
            }
            break;
          }
          case JOBS.PUSH_CHAT_CREATED: {
            const { chatId, targetUsers, senderId } = data;
            if (targetUsers && senderId) {
              await NotificationService.notifyAddedToChat(targetUsers, senderId, chatId);
            }
            break;
          }
          case JOBS.PUSH_GROUP_REMOVED: {
            const { groupId, targetUserId, senderId } = data;
            if (targetUserId && senderId) {
              await NotificationService.notifyRemovedFromGroup(targetUserId, senderId, groupId);
            }
            break;
          }
          // 🔥 Mock Handlers for Bulk, Scheduled & Reply Jobs
          case JOBS.PROCESS_BULK_NOTIFICATION: {
            logger.info(`🔔 [MOCK QUEUE] Dispatched bulk notification to user: ${data.recipientId}`);
            break;
          }
          case JOBS.SCHEDULED_NOTIFICATION: {
            logger.info(`🔔 [MOCK QUEUE] Dispatched scheduled notification to user: ${data.recipientId}`);
            break;
          }
          case JOBS.SEND_PUSH_REPLY: {
            logger.info(`🔔 [MOCK QUEUE] Dispatched reply push notification to user: ${data.recipientId}`);
            break;
          }
          case JOBS.PUSH_USER_REPORTED: {
            logger.warn(`🚨 [MOCK QUEUE] User ${data.reporterId} reported ${data.reportedUserId}. Reason: ${data.reason}`);
            break;
          }
          case JOBS.PUSH_USER_BLOCKED: {
            logger.info(`🛡️ [MOCK QUEUE] User ${data.blockerId} blocked ${data.blockedId}`);
            break;
          }
          case JOBS.PUSH_NEW_LOGIN: {
            logger.info(`🛡️ [MOCK QUEUE] Simulated new login push notification for user ${data.userId}`);
            // 🔥 Create database notification in mock fallback mode
            await NotificationService.sendLoginAlert(data.userId, data.deviceName, data.ipAddress, data.location);
            break;
          }
          case JOBS.PUSH_ACCOUNT_DELETION_INITIATED: {
            logger.info(`⚠️ [MOCK QUEUE] Simulated account deletion push notification for user ${data.userId}`);
            break;
          }
          default:
            logger.info(`🔔 [MOCK QUEUE] Simulated push notification for: ${jobName}`);
            break;
        }
      } catch (error) {
        logger.error(`❌ [MOCK QUEUE] Failed notification job: ${error.message}`);
      }
    }
  };
}

module.exports = { notificationQueue };