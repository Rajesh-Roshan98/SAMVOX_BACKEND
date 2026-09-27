/**
 * Standardized Socket.IO Event Names
 * Prevents string typos between the frontend and backend.
 */
const SOCKET_EVENTS = Object.freeze({
  // Connection Events
  CONNECT: "connect",
  DISCONNECT: "disconnect",
  CONNECT_ERROR: "connect_error",
  ERROR: "error",                 // Global socket error
  AUTH_ERROR: "auth:error",       // Authentication/Token errors over socket
  GROUP_ERROR: "group:error",     // Specific group errors
  MESSAGE_ERROR: "message:error", // Specific message errors
  USER_ERROR: "user:error",       // Specific user module errors
  SETTINGS_ERROR: "settings:error", // 🔥 Specific settings module errors
  CALL_ERROR: "call:error",       // Specific voice/video call errors
  SOCKET_RATE_LIMITED: "socket:rate_limited", // 🔥 Client feedback on rate limit breaches
  NOTIFICATION_ERROR: "notification:error",

  // ========================
  // AUTH MODULE SOCKET EVENTS
  // ========================
  // Client -> Server & Handshake
  AUTH_LOGIN: "auth:login",                 // Client socket authentication request
  AUTH_LOGOUT: "auth:logout",               // Client socket logout initiation
  AUTH_REFRESH: "auth:refresh",             // Client token refresh notification over socket

  // Server -> Client Security Alerts
  ACCOUNT_LOCKED: "auth:account_locked",     // Pushed when account gets locked due to failed logins
  SECURITY_ALERT: "auth:security_alert",     // Pushed on suspicious activity / password reset
  NEW_DEVICE_LOGIN: "auth:new_device_login", // Pushed to active devices when login occurs on new hardware
  PASSWORD_CHANGED: "auth:password_changed", // Forces re-authentication across active sessions

  // ========================
  // SESSION MODULE SOCKET EVENTS
  // ========================
  // Server -> Client Real-Time Session Pushes
  SESSION_CREATED: "session:created",         // Pushed to update active session lists on other devices
  SESSION_REVOKED: "session:revoked",         // Pushed to target socket to execute immediate remote logout
  OTHER_SESSIONS_REVOKED: "session:others_revoked", // Notifies all secondary devices they were terminated
  ALL_SESSIONS_REVOKED: "session:all_revoked", // Notifies all active sockets to terminate
  SESSION_ACTIVITY_UPDATED: "session:activity_updated", // Syncs last active time/IP across devices

  // ========================
  // USER & PRESENCE MODULE
  // ========================
  // Connection Status
  USER_ONLINE: "user:online",
  USER_OFFLINE: "user:offline",
  USER_LAST_SEEN: "user:last_seen",           // 🔥 Added explicit lastSeen event
  USER_STATUS_CHANGED: "user:status_changed", // 🔥 Added explicit statusMessage change event
  
  // 🔥 Teacher's Strategy: Presence & Status Updates
  USER_PRESENCE_CHANGE: "user:presence_change",   // Client -> Server (Set "away", "busy", statusMessage)
  USER_PRESENCE_UPDATED: "user:presence_updated", // Server -> Client (Broadcast presence to contacts)
  USER_PROFILE_UPDATED: "user:profile_updated",   // Server -> Client (Sync avatar/name changes across chats)
  USER_PRIVACY_UPDATED: "user:privacy_updated",   // Server -> Client (Sync lastSeen/readReceipts privacy changes)

  // 🔥 Teacher's Strategy: User Relationships
  USER_BLOCKED: "user:blocked",
  USER_UNBLOCKED: "user:unblocked",
  USER_MUTED: "user:muted",
  USER_UNMUTED: "user:unmuted",
  
  // Multi-Device Session Management
  USER_SESSION_EXPIRED: "user:session_expired",   // Forces logout on expired token

  // Settings
  SETTINGS_UPDATED: "settings:updated",           // Global settings sync across user devices
  SETTINGS_RESET: "settings:reset",               // Syncs UI when settings are restored to default
  PRIVACY_UPDATED: "privacy:updated",             // Real-time privacy toggle update (e.g., read receipts)
  THEME_CHANGED: "theme:changed",                 // Instant dark/light theme switch across user devices
  NOTIFICATIONS_UPDATED: "notifications:updated", // Real-time notification preference changes
  CHAT_SETTINGS_UPDATED: "chat_settings:updated", // Syncs enterToSend, fontSize, or wallpaper preferences
  SECURITY_SETTINGS_UPDATED: "security_settings:updated", // Syncs 2FA, session timeouts, and security alerts

  // Chat & Messages
  JOIN_ROOM: "room:join",
  LEAVE_ROOM: "room:leave",
  JOIN_ACTIVE_CHATS: "join_active_chats",
  LEAVE_ACTIVE_CHATS: "leave_active_chats",
  
  MESSAGE_DELIVERED: "message:delivered",
  MESSAGE_SEEN: "message:seen",
  MESSAGE_DELETED: "message:deleted",
  MESSAGE_EDITED: "message:edited",
  MESSAGE_READ_BULK: "message:read_bulk",         // 🔥 Efficient bulk mark as read
  // 🔥 NEW: Message Module Events (All Phases integrated)
  MESSAGE_SEND: "message:send",
  MESSAGE_RECEIVED: "message:receive",
  MESSAGE_REACTION: "message:reaction",
  MESSAGE_REACTION_REMOVED: "message:reaction_removed", // 🔥 NEW
  MESSAGE_MENTION: "message:mention",
  MESSAGE_POLL: "message:poll",
  MESSAGE_STARRED: "message:starred", // 🔥 NEW (Useful if syncing across multiple devices for the same user)
  MESSAGE_PINNED: "message:pinned", // 🔥 ADD THIS LINE

  // Live Location Sharing
  LOCATION_SHARE_START: "location:share_start",
  LOCATION_UPDATE: "location:update",
  LOCATION_SHARE_STOP: "location:share_stop",

  // ========================
  // CHAT CONTAINER EVENTS
  // ========================
  // Client -> Server
  CHAT_JOIN: "chat:join",
  CHAT_LEAVE: "chat:leave",
  CHAT_ARCHIVE: "chat:archive",
  CHAT_MUTE: "chat:mute",
  CHAT_PIN: "chat:pin",
  CHAT_CLEARED: "chat:cleared",               // Tells other devices to wipe the UI screen
  CHAT_UNREAD_UPDATED: "chat:unread_updated", // Syncs the little red notification bubble across devices

  // Server -> Client
  CHAT_CREATED: "chat:created",
  CHAT_UPDATED: "chat:updated",
  CHAT_DELETED: "chat:deleted",
  CHAT_ARCHIVED: "chat:archived",
  CHAT_MUTED: "chat:muted",
  CHAT_PINNED: "chat:pinned",
  CHAT_RESTORED: "chat:restored",
  CHAT_PARTICIPANT_ADDED: "chat:participant_added",
  CHAT_PARTICIPANT_REMOVED: "chat:participant_removed",

  // ========================
  // GROUP MODULE EVENTS
  // ========================
  
  // 🔥 NEW: Client -> Server Request Events (Teacher's Fix to prevent event loops)
  GROUP_UPDATE_REQUEST: "group:update_request",
  GROUP_MEMBER_UPDATE_REQUEST: "group:member_update_request",
  
  // Group lifecycle & metadata
  GROUP_UPDATED: "group:updated",
  GROUP_DELETED: "group:deleted",
  GROUP_CREATED: "group:created",
  
  // Membership actions
  GROUP_MEMBER_UPDATE: "group:member_update",
  GROUP_MEMBER_ADDED: "group:member_added",
  GROUP_MEMBER_REMOVED: "group:member_removed",
  GROUP_MEMBER_LEFT: "group:member_left",
  
  // Roles & permissions
  GROUP_OWNER_CHANGED: "group:owner_changed",
  GROUP_ADMIN_ADDED: "group:admin_added",
  GROUP_ADMIN_REMOVED: "group:admin_removed",
  
  // Invite & Request system
  GROUP_JOIN_REQUEST: "group:join_request",
  GROUP_JOIN_REQUEST_RECEIVED: "group:join_request_received", // Backend broadcasts this to Admins
  GROUP_JOIN_APPROVED: "group:join_approved",
  GROUP_JOIN_REJECTED: "group:join_rejected",
  GROUP_INVITE_SENT: "group:invite_sent",
  GROUP_INVITE_ACCEPTED: "group:invite_accepted",
  GROUP_INVITE_REJECTED: "group:invite_rejected",
  GROUP_INVITE_EXPIRED: "group:invite_expired",
  
  GROUP_SETTINGS_EDITING: "group:settings_editing",
  GROUP_SETTINGS_EDITING_STOPPED: "group:settings_editing_stopped",
  GROUP_SETTINGS_UPDATED: "group:settings_updated", // 🔥 NEW: Specific event for permissions and settings

  // ========================
  // WEBRTC CALLING MODULE (Voice & Video)
  // ========================
  CALL_INITIATE: "call:initiate",
  CALL_INCOMING: "call:incoming",
  CALL_ACCEPT: "call:accept",
  CALL_REJECT: "call:reject",
  CALL_END: "call:end",
  CALL_OFFER: "call:offer",                       // WebRTC SDP Offer
  CALL_ANSWER: "call:answer",                     // WebRTC SDP Answer
  ICE_CANDIDATE: "call:ice_candidate",            // WebRTC ICE Candidate
  CALL_USER_BUSY: "call:user_busy",
  CALL_USER_OFFLINE: "call:user_offline",

  // Typing Indicators
  TYPING_START: "typing:start",
  TYPING_STOP: "typing:stop",
  RECORDING_VOICE_START: "voice:recording_start", // 🔥 Future-proof for voice messages
  RECORDING_VOICE_STOP: "voice:recording_stop",

  // ========================
  // NOTIFICATION MODULE SOCKET EVENTS
  // ========================
  // Server -> Client Broadcasts (Real-Time Pushes & UI Sync)
  NOTIFICATION_NEW: "notification:new",                     // Pushed when a new notification is generated
  NOTIFICATION_READ: "notification:read",                   // Syncs read state across open tabs/devices
  NOTIFICATION_DELETED: "notification:deleted",             // Syncs deletion across open tabs/devices
  NOTIFICATION_COUNT_UPDATED: "notification:count_updated", // Pushes updated total unread count (for badge counters)

  // Client -> Server Actions (Fast-path Socket Operations)
  NOTIFICATION_MARK_READ: "notification:mark_read",         // Client requests marking a specific notification as read
  NOTIFICATION_MARK_ALL_READ: "notification:mark_all_read", // Client requests marking all notifications as read
  NOTIFICATION_MARK_MANY_READ: "notification:mark_many_read", 
  NOTIFICATION_GET_COUNT: "notification:get_count",           
  NOTIFICATION_DELIVERED_ACK: "notification:delivered_ack",   

  HIGH_VOLUME_EVENTS: [
    "typing:start",
    "typing:stop",
    "message:seen",
    "voice:recording_start",
    "voice:recording_stop",
    "location:update",
    "call:ice_candidate"
  ]
});

module.exports = SOCKET_EVENTS;