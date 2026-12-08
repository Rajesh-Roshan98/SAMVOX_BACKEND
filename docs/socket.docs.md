# SAMVOX Real-Time WebSocket Architecture

> **SAMVOX** (*Samvaad* + *Vox*) — *Where Conversations Connect.*

This document outlines the architecture, security protocols, and event lifecycle of the SAMVOX WebSocket server (powered by `Socket.io`). 

To ensure maximum performance and maintainability, the real-time engine is heavily modularized. It follows a strict Separation of Concerns, completely isolating authentication, room management, event handling, and TCP-layer rate limiting.

## Table of Contents
1. [Connection & Security Lifecycle](#1-connection--security-lifecycle)
2. [Directory & Module Breakdown](#2-directory--module-breakdown)
3. [Security, Anti-Spoofing & Rate Limiting](#3-security-anti-spoofing--rate-limiting)
4. [The Event-Bus Pattern (REST + Socket Hybrid)](#4-the-event-bus-pattern-rest--socket-hybrid)
5. [Standard Event Dictionary](#5-standard-event-dictionary)

---

## 1. Connection & Security Lifecycle

Every incoming Socket connection must pass through a strict security pipeline before it is allowed to join any rooms or transmit data.

*   **Handshake Interception:** The client initiates a connection, passing their JWT access token in the `auth` payload (`socket.handshake.auth.token`).
*   **Blacklist & Token Verification (`socketAuthMiddleware.js`):**
    1. **Revocation Cache Check:** Intercepts the handshake and queries an in-memory revocation cache to block revoked or invalidated tokens in $O(1)$ time.
    2. **Cryptographic JWT Verification:** Validates the signature and extracts `userId` and `deviceId`.
    3. **Active Session Verification:** Queries MongoDB `Session` collection (`findCurrentSession`) matching `userId` and `deviceId` to verify the hardware session is valid and active.
    4. **Account Standing:** Verifies the user exists, is not suspended (`isActive !== false`), and is not pending deletion (`isDeleted` + `deletionScheduledAt`).
*   **Connection Rate Limiting:** The server checks Redis (`checkSocketConnectionLimit`) to prevent rapid connection toggling from exhausting server resources.
*   **Context Attachment:** Populates verified metadata on the socket instance:
    * `socket.userId` (string)
    * `socket.deviceId` (verified hardware ID from token payload)
    * `socket.sessionId` (MongoDB Session document ID)
    * `socket.user` (`{ _id, userId, name, email, role, isActive }`)
*   **Registry Mapping (`socketRegistry.js`):** Maps `userId -> Map(socketId -> { socket, deviceId, sessionId })` in memory while maintaining distributed presence sets with a transient expiration window for cross-process presence discovery.
*   **Room Subscriptions & Activity Sync (`connectionHandler.js`):**
    * Automatically joins the personal room (`user_<userId>`), global presence room (`global_presence`), and device-specific room (`user:<userId>:device:<deviceId>`).
    * Direct chat and group conversation room subscriptions require asynchronous database authorization before `socket.join()`.
    * Asynchronously updates the database session activity timestamp, client IP, and User-Agent via `SessionService.updateSessionActivity`.

---

## 2. Directory & Module Breakdown

The `src/socket/` directory is strictly divided by operational responsibility:

### 📁 `/middleware` (The Gatekeepers & Firewalls)
*   Contains `socketAuthMiddleware.js` and `socketRateLimiter.js`.
*   **Responsibility:** Blocks unauthorized connections, prevents event spam, and attaches verified user identities to the socket object.

### 📁 `/rooms` (The Broadcasters)
*   Contains `chatRooms.js`, `groupRooms.js`, and `presenceRooms.js`.
*   **Responsibility:** Manages joining and leaving isolated communication channels (MongoDB ObjectIds). Ensures that typing indicators and read receipts only go to the specific users involved in that exact conversation.

### 📁 `/handlers` (The Listeners)
*   Contains `messageHandler.js`, `groupHandler.js`, `typingHandler.js`, `seenHandler.js`, `connectionHandler.js`, `onlineStatusHandler.js`, `notificationHandler.js`, etc.
*   **Responsibility:** Listens for specific client events and executes the appropriate logic (e.g., broadcasting a message, updating an online status, marking notifications read) using fast-path validation.

### 📁 `/utils` (The Bridge)
*   Contains `groupEmitters.js`, `messageEmitters.js`, `settingsEmitters.js`, `notificationEmitters.js`, and `socketHelpers.js`.
*   **Responsibility:** Provides helper functions that allow the standard REST API (Controllers/Services) to trigger WebSocket emissions safely without crashing the HTTP controllers.

---

## 3. Security, Anti-Spoofing & Rate Limiting

To prevent malicious actors from exploiting the real-time engine, the following security rules are hardcoded into the architecture:

*   **Socket Rate Limiting (The TCP Firewall):** Every incoming packet (except passive UI events like typing) passes through `socketRateLimiter.js`. Backed by Redis, it enforces dynamic sliding-window rate limits across operational domains to defend against abuse and flooding attacks:
    *   **Messages:** Regulated throughput per sliding time window to prevent chat flooding.
    *   **Group Actions:** Throttled to protect database read/write capacity.
    *   **Seen Receipts:** Optimized threshold allowing rapid scrolling while suppressing synchronization loops.
    *   **Connections:** Strict handshake rate limits to prevent socket flapping and connection exhaustion.
    *   **User Actions:** Throttled to prevent presence and typing indicator spam.
    *   **Settings Updates:** Rate-limited to prevent cross-device synchronization loops.
    *   **Notification Actions:** Throttled per-user to prevent inbox read/delete abuse.
    *   *Note on Fail-Open Strategy:* If the Redis server goes offline, the CacheService gracefully "Fails Open", allowing packets through so the chat application remains fully functional during cache outages.
*   **Sender & Hardware Impersonation Prevention:** In all real-time event handlers (`messageHandler.js`, `groupHandler.js`, `notificationHandler.js`), the server **completely ignores** any client-submitted `sender`, `userId`, or `deviceId`. It forcefully binds the authenticated context from `socket.userId` and `socket.deviceId` established during JWT authentication.
*   **Token & Session Revocation Synchronization:** If an access token is blacklisted during REST logout or if a device session is deleted via `DELETE /api/v1/sessions/:sessionId`, `SocketRegistry.disconnectDevice` target-disconnects only the sockets associated with that specific `deviceId` without interrupting the user's other active hardware.
*   **Asynchronous Room-Membership Authorization (BOLA Mitigation):** To prevent Broken Object Level Authorization (BOLA) attacks where an authenticated socket attempts to snoop on private conversations by guessing or obtaining conversation IDs, `chatRooms.js` and `groupRooms.js` enforce asynchronous database authorization prior to invoking `socket.join()`:
    *   **Direct Chat Rooms (`chatRooms.joinChat` via `join_active_chats`):** Queries `ChatRepository.findChatById(chatId)` and `AccessControl.isChatParticipant(chat, userId)`. If the user is not a participant, `socket.join()` is blocked, and the server emits `chat_error` with `code: "CHAT_006"` (`"Unauthorized to join this chat room"`).
    *   **Group Chat Rooms (`groupRooms.joinGroup` via `room:join` / `join_active_chats`):** Queries `GroupRepository.findById(groupId)` and `AccessControl.getGroupRole(group, userId)`. If the group does not exist, the server emits `group_error` with `code: "GROUP_001"` (`"Group not found or access denied"`). If the user is not an active member, `socket.join()` is blocked, and the server emits `group_error` with `code: "GROUP_002"` (`"Unauthorized to join this group room"`).
*   **Room Isolation:** Sockets can only broadcast events (like `MESSAGE_DELIVERED` or `TYPING`) to conversation rooms they have legitimately joined. They cannot emit events to target IDs outside their authorized membership.
*   **Graceful Degradation:** If a socket handler throws an error, the server catches it in a `try/catch` block, logs it dynamically to the centralized logger, and emits a standardized error event (`error`, `auth:error`, `user:error`, `group:error`, `chat_error`, `message:error`, `settings:error`, `notification:error`).

---

## 4. The Event-Bus Pattern (REST + Socket Hybrid)

SAMVOX utilizes a hybrid architecture for heavy data mutations to guarantee database integrity.

1.  **Heavy Mutations go to REST:** Actions like uploading media, editing messages, transferring group ownership, modifying account settings, or scheduling account deletion are sent via standard HTTP POST/PATCH/DELETE requests.
2.  **Database Transaction:** The REST Controller and Service validate the action, process security rules (e.g., password verification in Auth), and save changes to MongoDB.
3.  **EventBus Trigger:** Upon database success, the REST Service fires an internal Node.js `EventEmitter` signal (e.g., `SETTINGS.UPDATED`, `USER.PROFILE_UPDATED`, or `USER.SESSION_TERMINATED`).
4.  **Socket Broadcast:** The Socket server (`Emitters.js` / Handlers) listens to this internal signal and instantly broadcasts the newly updated data or force-logout commands to connected clients in the appropriate room.

*This guarantees that the frontend UI never updates with "ghost data" that failed to save to the database.*

---

## 5. Standard Event Dictionary

Below are the core Socket.io events the frontend must listen for and emit:

### Connection & Rooms
*   `room:join` / `room:leave` (Client -> Server): Dynamically joins/leaves a specific room container (requires verified participant/membership authorization).
*   `join_active_chats` / `leave_active_chats` (Client -> Server): Subscribes/unsubscribes the user to their active 1-on-1 and Group rooms upon login/logout with individual room membership authorization.
*   `error` (Server -> Client): Global standardized error packet (used for rate-limiting blocks).
*   `chat_error` (Server -> Client): Direct chat authorization failure (e.g., `CHAT_006` when non-participant attempts to join chat).
*   `group_error` (Server -> Client): Group authorization failure (e.g., `GROUP_001` group not found, `GROUP_002` non-member attempt to join group).
*   `socket:rate_limited` (Server -> Client): Client feedback when rate limit breaches occur.

### User & Presence Module
*   `user:presence_change` (Client -> Server): Sets custom presence ("away", "busy") and status messages.
*   `user:online` / `user:offline` (Server -> Client): Broadcasts to the `global_presence` room when a user connects their first device or disconnects their last device.
*   `user:presence_updated` (Server -> Client): Broadcasts custom presence changes (away/busy/status message) to active contacts.
*   `user:profile_updated` (Server -> Client): Syncs avatar/name changes across all active chats.
*   `user:privacy_updated` (Server -> Client): Syncs lastSeen/readReceipts privacy toggles across devices.
*   `user:last_seen` / `user:status_changed` (Server -> Client): Relays specific temporal presence states.

### User Relationships & Safety
*   `user:blocked` / `user:unblocked` (Server -> Client): Instructs the UI to remove/restore interactions with a target user.
*   `user:muted` / `user:unmuted` (Server -> Client): Toggles notification sounds/alerts for a specific user across devices.

### Authentication Module (`auth:*`)
*   `auth:login` (Client -> Server): Client socket authentication request.
*   `auth:logout` (Client -> Server): Client socket logout notification.
*   `auth:refresh` (Client -> Server): Client token rotation handshake notification.
*   `auth:account_locked` (Server -> Client): Emitted when an account is temporarily locked due to consecutive failed password attempts.
*   `auth:security_alert` (Server -> Client): Pushed to active devices on suspicious activity, location jumps, or credential updates.
*   `auth:new_device_login` (Server -> Client): Pushed to existing active sessions when a login occurs on new hardware.
*   `auth:password_changed` (Server -> Client): Forces re-authentication across active sessions when credentials change.
*   `auth:error` (Server -> Client): Authentication and token validation errors over WebSocket.

### Multi-Device Session Management (`session:*` & `user:*`)
*   `session:created` (Server -> Client): Pushed to update active device directories on secondary screens when a new login occurs.
*   `session:revoked` (Server -> Client): Emitted directly to target sockets before disconnect when an individual device session is revoked remotely.
*   `session:others_revoked` (Server -> Client): Notifies all secondary devices that their sessions were terminated via "Log out other devices".
*   `session:all_revoked` (Server -> Client): Notifies all active sockets to terminate on global logout or password reset.
*   `session:activity_updated` (Server -> Client): Real-time synchronization of last active timestamps across devices.
*   `user:session_expired` (Server -> Client): Forces logout on token expiration.
*   `user:logout_all` (Server -> Client): Global session revocation broadcast.
*   `user:force_logout` (Server -> Client): Targeted command instructing the client to purge stored tokens and return to login.

### Settings Module (Cross-Device Sync)
*   `settings:updated` (Server -> Client): Global settings payload sync when changes occur on another device.
*   `settings:reset` (Server -> Client): Alerts UI components that preferences have reverted to system defaults.
*   `privacy:updated` (Server -> Client): Real-time UI refresh for `showOnlineStatus`, `readReceipts`, etc.
*   `theme:changed` (Server -> Client): Instant dark/light mode switch across all user instances.
*   `notifications:updated` (Server -> Client): Syncs push notification toggles.
*   `chat_settings:updated` (Server -> Client): Syncs `enterToSend`, `fontSize`, or `wallpaper` changes.
*   `security_settings:updated` (Server -> Client): Syncs 2FA, session timeout limits, and login alerts.

### Chat Containers (The Unified Inbox)
*   **Client -> Server Requests:** `chat:join`, `chat:leave`, `chat:archive`, `chat:mute`, `chat:pin`, `chat:cleared`, `chat:unread_updated`.
*   **Server -> Client Relays:**
    *   `chat:created`: A new 1-on-1 or Group chat was formed.
    *   `chat:updated`: Metadata (like theme or avatar) changed.
    *   `chat:deleted` / `chat:restored`: Chat was removed/restored for the user.
    *   `chat:archived` / `chat:muted` / `chat:pinned`: Status toggles for the sidebar UI.
    *   `chat:participant_added` / `chat:participant_removed`: Roster changes.

### Messaging (Fast-Path & Acknowledgments)
*   `message:send` (Client -> Server): Fast-path for pure-text instant delivery.
*   `message:delivered` (Bi-directional): Triggers the "Double Tick" UI.
*   `message:receive` (Server -> Client): Alerts the UI that a new message has arrived.
*   `message:edited` (Server -> Client): Updates the UI content of a previously sent message.
*   `message:deleted` (Server -> Client): Removes a message from the UI.
*   `message:reaction` / `message:reaction_removed` (Server -> Client): Appends or removes an emoji reaction to a message bubble.
*   `message:starred` / `message:pinned` (Server -> Client): Updates the UI to highlight important messages.
*   `message:mention` (Server -> Client): Alerts the UI when a user is tagged in a chat.
*   `message:poll` (Server -> Client): Broadcasts a new poll or poll vote update.

### Presence & UI Indicators (Chat specific)
*   `typing:start` / `typing:stop` (Bi-directional): Controls the typing bubble animation (throttled by Redis).
*   `voice:recording_start` / `voice:recording_stop` (Bi-directional): Indicates a voice note is being recorded.
*   `message:seen` (Client -> Server): Triggers the "Blue Tick" UI when a user opens a chat or scrolls through messages.
*   `message:read_bulk` (Server -> Client): Efficiently marks multiple messages as read without spamming socket events.

### Group Module (Metadata & Lifecycle)
*   `group:update_request` / `group:member_update_request` (Client -> Server): Fast-path secure actions for groups.
*   `group:created` (Server -> Client): Broadcasts to members when a new group is formed.
*   `group:updated` (Server -> Client): Broadcasts when a group's name, description, avatar, or visibility changes.
*   `group:settings_updated` (Server -> Client): Broadcasts when an Admin changes core permissions (instantly locks/unlocks frontend UI elements).
*   `group:deleted` (Server -> Client): Alerts the UI to remove the group from the inbox and eject users from the active chat room.
*   `group:error` (Server -> Client): Standardized error format specific to group actions.

### Group Membership & Roles
*   `group:member_added` (Server -> Client): Informs active clients that a new user has joined the group.
*   `group:member_removed` (Server -> Client): Informs active clients that a user was kicked.
*   `group:member_left` (Server -> Client): Informs active clients that a user voluntarily left.
*   `group:owner_changed` (Server -> Client): Broadcasts a successful transfer of group ownership.
*   `group:admin_added` / `group:admin_removed` (Server -> Client): Broadcasts changes to a user's administrative privileges.

### Group Join Requests (Private Groups)
*   `group:join_request` (Client -> Server): Fast-path for a user requesting to join.
*   `group:join_request_received` (Server -> Client): Pings online Admins that a user is requesting entry.
*   `group:join_approved` (Server -> Client): Pings the requesting user that they were accepted into the group.
*   `group:join_rejected` (Server -> Client): Pings the requesting user that their request was denied.
*   `group:invite_sent` (Server -> Client): Pings a user that they have been invited to a group.
*   `group:invite_accepted` / `group:invite_rejected` (Client -> Server): Acknowledges the user's response to an invite.
*   `group:invite_expired` (Server -> Client): Alerts the UI that a pending invite link is no longer valid.

### Group UI Relays (Non-Destructive)
*   `group:settings_editing` / `group:settings_editing_stopped` (Bi-directional): Lightweight relays to show an "Admin is editing settings..." typing-style indicator without hitting the database.

### Notification Module (`notification:*`)
*   **Server -> Client Broadcasts (Real-Time Pushes & Cross-Device Sync):**
    *   `notification:new`: Dispatched directly to the recipient's personal user room (`user:<userId>`) upon notification creation. Payload contains the fully projected notification object.
    *   `notification:count_updated`: Dispatched whenever unread notification count changes, syncing badge counters across all active tabs and devices (`{ unreadCount: 0, categories: { CHAT: 0, GROUP: 0, ACCOUNT: 0, SYSTEM: 0, SECURITY: 0 } }`).
    *   `notification:read`: Broadcasted when a notification or batch is marked as read, instantly synchronizing UI indicators across secondary sessions (`{ notificationId: "", notificationIds: [], isAllRead: false, category: null }`).
    *   `notification:deleted`: Broadcasted when notifications are soft-deleted to prune open tray views on all connected screens (`{ notificationId: "", notificationIds: [] }`).
    *   `notification:error`: Standardized error packet returned when a client socket notification operation fails or is rate-limited (`{ error: "...", errorCode: "..." }`).
*   **Client -> Server Actions (Fast-Path Socket Operations):**
    *   `notification:mark_read`: Client requests marking a single notification as read (`{ notificationId: "" }` or raw ID string). Protected by adaptive rate limiting.
    *   `notification:mark_all_read`: Client requests marking all notifications as read across the inbox or filtered by category (`{ category: "CHAT" }`).
    *   `notification:mark_many_read`: Fast-path batch mark-read for multiple selected notifications (`{ notificationIds: ["", ""] }`).
    *   `notification:get_count`: Client requests fresh badge counts upon connection wake or tab foregrounding (`{ category: null }`). Server responds with `notification:count_updated`.
    *   `notification:delivered_ack`: Client acknowledges in-app rendering of a notification, updating delivery receipt state in the database (`{ notificationId: "" }`).