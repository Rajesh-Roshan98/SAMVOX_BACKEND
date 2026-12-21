# SAMVOX — Backend Architecture & System Design

> **SAMVOX** (*Samvaad* + *Vox*) — *Where Conversations Connect.*

This document provides a high-level overview of the SAMVOX backend architecture. This system is built using a strict **Layered (N-Tier) Architecture** combined with an **Event-Driven asynchronous processing model** to ensure massive scalability, maintainability, and clean separation of concerns.

## Table of Contents
1. [The Core Tech Stack](#1-the-core-tech-stack)
2. [Request Lifecycle (Data Flow)](#2-request-lifecycle-data-flow)
3. [Directory Structure Breakdown](#3-directory-structure-breakdown)
4. [Key Architectural Decisions](#4-key-architectural-decisions)
5. [Centralized Error Handling](#5-centralized-error-handling)
6. [Modular Socket Architecture](#6-modular-socket-architecture)
7. [Storage & Media Handling](#7-storage--media-handling)
8. [Three-Tier Maintenance Architecture](#8-three-tier-maintenance-architecture)
9. [Authentication & Account Security Architecture](#9-authentication--account-security-architecture)
10. [Multi-Device Session Architecture](#10-multi-device-session-architecture)
11. [User Engine Architecture](#11-user-engine-architecture)
12. [Chat Engine Architecture](#12-chat-engine-architecture)
13. [Group Engine Architecture](#13-group-engine-architecture)
14. [Message Engine Architecture](#14-message-engine-architecture)
15. [Settings Engine Architecture](#15-settings-engine-architecture)
16. [Background Jobs & Garbage Collection Engine](#16-background-jobs--garbage-collection-engine)
17. [Notification Engine Architecture](#17-notification-engine-architecture)
18. [Logging Architecture](#18-logging-architecture)
19. [Testing Architecture](#19-testing-architecture)
---

## 1. The Core Tech Stack

* **Runtime:** Node.js + Express.js
* **Primary Database:** MongoDB (via Mongoose) for persistent, heavily indexed document storage.
* **Cache & Message Broker:** Redis (via `ioredis`) for rapid session lookups, rate limiting, and queue management.
* **Real-Time Engine:** Socket.io for bidirectional, low-latency communication.
* **Background Jobs:** node-cron for scheduled maintenance and BullMQ for heavy off-thread tasks.
* **Storage Provider:** Cloudinary (Primary Cloud) with a local file system fallback for temporary processing.

---

## 2. Request Lifecycle (Data Flow)

Every HTTP request follows a strict, unidirectional flow through the application layers. This prevents "Spaghetti Code" and ensures business logic is completely isolated from database queries.

1. **Route (`/routes`):** Receives the HTTP request and passes it to route-level middleware.
2. **Middleware (`/middleware`, `/security`, & `/validations`):** 
    * `requestContextMiddleware` extracts IP, User-Agent, platform, device ID, and GeoIP metadata.
    * `csrfProtection` validates HMAC-signed CSRF tokens on state-changing operations.
    * `authMiddleware` verifies JWTs and asserts device binding.
    * Joi validates the incoming payload shape.
3. **Controller (`/controllers`):** Extracts `req.body`/`req.user`/`req.device`, acts as the orchestrator, and calls the Service layer.
4. **Service (`/services`):** Contains the core **Business Logic**. Enforces rules, checks permissions, and determines *what* needs to happen.
5. **Repository (`/repositories`):** Contains the **Database Logic**. Executes the Mongoose queries. The Service layer never writes Mongoose code directly.
6. **Mapper & DTO (`/mappers`, `/dto`):** Transforms the raw Mongoose document into a safe Data Transfer Object (stripping passwords, formatting dates) before sending it back to the Controller.
7. **Success Response (`/utils/ApiResponse`):** The Controller sends a standardized JSON response back to the client.
8. **Error Fallback (`/utils/ApiError`):** If an error occurs *anywhere* in this lifecycle, it is thrown as an `ApiError` and falls directly to the global `errorMiddleware` for standard formatting.

---

## 3. Directory Structure Breakdown

The `src/` directory is organized strictly by technical responsibility.

| Directory | Responsibility |
| :--- | :--- |
| `/cache` | Redis connection lifecycle and centralized caching keys. |
| `/config` | Centralized environment layer (`envConfig.js`), boot-time fail-fast validation (`validateEnv.js`), feature flags, database connections, and third-party setups. |
| `/constants` | Frozen objects for Enums (Roles, HTTP Status Codes, Error Codes) to eliminate magic strings. |
| `/controllers` | HTTP orchestration (Request parsing and Response sending). |
| `/dto` | Data Transfer Objects shaping inbound and outbound payloads. |
| `/events` | Node `EventEmitter` bus for decoupling internal system events (e.g., triggering sockets from REST routes). |
| `/jobs` | Cron jobs for asynchronous garbage collection and system cleanup. |
| `/mappers` | Plain-object data projection and sanitization mappers. |
| `/middleware` | Request interceptors (Rate limiting, Authentication, Maintenance, File Uploading, Global Error Handling). Note: `roleMiddleware.js` is dormant and reserved for future global system-admin functionality. |
| `/models` | Mongoose schemas defining the MongoDB document structures. |
| `/queues` | BullMQ Redis job producers and worker processors. |
| `/repositories` | Encapsulated database queries and aggregations. |
| `/routes` | Express router definitions, endpoint mapping, and feature-level maintenance guards. |
| `/security` | CSRF token generation, cryptographic signing, and verification engine (`csrf.js`). |
| `/services` | The brain of the app. Core business logic and rules. |
| `/socket` | Real-time architecture separated into Rooms, Handlers, and Middleware. |
| `/utils` | Global helper functions, standardized `ApiError`/`ApiResponse` classes, and Loggers. |
| `/validations` | Joi schemas to validate incoming client data strictly. |

---

## 4. Key Architectural Decisions

### 1. The Repository Pattern Concept
By strictly separating the `Service` layer from the `Model` logic, the application remains highly testable. The Controllers do not know how data is saved; they only know how to ask the Service for it. 

### 2. Event-Driven Background Jobs
Real-time chat requires the main Node.js event loop to be as fast as possible. Any slow operations—such as hard-deleting thousands of orphaned files or expired tokens—are pushed to background jobs (`cleanupJob.js`) that run during off-peak hours using Non-Blocking asynchronous file system methods.

### 3. Strict Single Source of Truth Env Layer & Boot Guard
All process environment variables are mapped strictly through `src/config/envConfig.js` without hidden fallback defaults masking missing configurations. Before the Express app initializes, `src/config/validateEnv.js` executes fail-fast validation:
* **Core Integrity:** Asserts that `PORT`, `NODE_ENV`, `CLIENT_URL`, `DB_URL`, `STORAGE_PROVIDER`, `CSRF_HMAC_SECRET`, and JWT secrets are defined.
* **Production CORS Fail-Fast:** In production (`NODE_ENV === "production"`), `src/config/corsConfig.js` strictly requires `CLIENT_URL` to be present. Missing `CLIENT_URL` immediately throws a fatal exception rather than defaulting to `localhost`.
* **Type Safety:** Validates integer parsing for `PORT` and `SMTP_PORT` to prevent runtime crashes.
* **Cryptographic Constraints:** Enforces a 64-character hex string requirement for `ENCRYPTION_KEY` (AES-256) and a minimum length of 32 characters for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `CSRF_HMAC_SECRET` in production.
* **Endpoint Syntax:** Validates `MAINTENANCE_DISABLED_ENDPOINTS` syntax (`METHOD:/path`) using parameter-safe first-colon splitting (`indexOf(":")`) to support route params (e.g., `DELETE:/api/v1/users/:id`).

### 4. Cryptographic Context-Bound CSRF Engine
To eliminate Cross-Site Request Forgery (CSRF) across Single Page Applications (SPA), SAMVOX implements a cryptographically signed Double-Submit Cookie pattern:
* **Payload Structure:** Each token contains a random `nonce`, an integer timestamp `expiresAt` (2-hour TTL), and an entity context ID (`contextId`), signed with HMAC-SHA256 using dedicated `CSRF_HMAC_SECRET`.
* **State Binding:** Unauthenticated clients obtain a token bound to context `"anon"`. Upon login or token refresh, the CSRF token is cryptographically upgraded and bound directly to the user's active MongoDB `Session._id` (`enforceSessionBinding`).
* **Multi-Layer Validation:** `CsrfSecurity.verifyCsrf` inspects the `x-csrf-token` header against the cookie (`__Host-XSRF-TOKEN` in production, `XSRF-TOKEN` in dev), validates Origin/Referer integrity, and verifies W3C `Sec-Fetch-Site` browser metadata (`same-origin`/`same-site`).

### 5. Universal Rate Limiting Dispatcher Architecture (`rateLimitMiddleware`)
To protect against Denial of Service (DoS), brute-force credential stuffing, and scraping, SAMVOX standardizes route rate limiting through a centralized factory dispatcher pattern:
* **Universal Dispatcher:** Routes consume `rateLimitMiddleware("type")` mapping to configured limit categories in `src/config/rateLimitConfig.js` (`global`, `health`, `auth`, `otp`, `passwordReset`, `session`, `message`, `chat`, `upload`, `profile`, `group`, `user`, `settings`, `dataExport`, `notification`, `readNotification`, `deleteNotification`, `contact`).
* **Redis-Backed with Graceful Fallback:** Uses `rate-limit-redis` to maintain distributed state across server instances. If Redis is unavailable or unconfigured, the limiter store gracefully falls back to local in-memory tracking without halting request execution.
* **Hybrid Key Identification:** Generates keys based on `req.user?.userId || req.ip` for authenticated routes, and `req.ip` for public auth endpoints.
* **Standardized Error Output:** On rate limit breach, the handler returns HTTP `429 Too Many Requests` matching the standard `ApiResponse` envelope with `errorCode: "SYS_002"` (`RATE_LIMIT_EXCEEDED`) and dynamic `retryAfter` calculation.

---

## 5. Centralized Error Handling

The application entirely avoids scattered `res.status(500).json(...)` calls. 

* **The `ApiError` Class:** Services and Controllers simply `throw new ApiError(STATUS, MESSAGE, ERROR_CODE)`. 
* **The Interceptor:** The global `errorMiddleware.js` catches these thrown errors at the very end of the Express pipeline.
* **Standardized Dictionaries:** It maps the error to our internal dictionary (e.g., `SYS_001` for Maintenance, `FILE_002` for Bad Upload) and guarantees a perfectly uniform JSON error response to the frontend. This allows the frontend React application to map specific UI states to specific backend error codes rather than relying solely on HTTP status codes.

---

## 6. Modular Socket Architecture

Instead of dumping all real-time logic into a massive, unreadable `socket.js` file, WebSockets are treated with the same architectural rigor as HTTP routes.

* **Authentication & Session Handshake:** Intercepts incoming socket handshakes in `socketAuthMiddleware.js`. Verifies:
  1. $O(1)$ Token Revocation Cache check.
  2. Cryptographic JWT signature and payload validity.
  3. Active hardware session presence in MongoDB (`findCurrentSession` using `decoded.userId` and `decoded.deviceId`).
  4. Account standing (blocks suspended accounts and soft-deleted accounts in 30-day grace period).
  5. Attaches `socket.userId`, `socket.deviceId`, `socket.sessionId`, and `socket.user` directly to the instance.
* **TCP-Layer Rate Limiting (The Firewall):** Every incoming packet passes through `socketRateLimiter.js`. Backed by Redis, it enforces strict time-windows for distinct domains (messages, connections, group actions, seen receipts) and blocks spam instantly. It employs an enterprise "Fail-Open" strategy: if the Redis cache temporarily crashes, the firewall gracefully allows packets through so the chat app remains online.
* **Multi-Device Registry & Room Routing:**
  * `SocketRegistry.js` maintains an in-memory map of `userId -> Map(socketId -> { socket, deviceId, sessionId })` alongside distributed presence sets with a transient expiration window.
  * Supports granular remote device terminations (`disconnectDevice`, `disconnectOtherDevices`, `disconnectAll`) that emit `session:revoked` events before closing connections.
  * Sockets join personal rooms (`user:<userId>`), global presence rooms (`global_presence`), and device-specific rooms (`user:<userId>:device:<deviceId>`).
* **Asynchronous Room-Membership Authorization (BOLA Mitigation):** To prevent Broken Object Level Authorization (BOLA) attacks where an authenticated socket attempts to join private conversations by guessing or obtaining conversation IDs, `chatRooms.js` and `groupRooms.js` enforce asynchronous database authorization prior to invoking `socket.join()`:
  * **Direct Chat Rooms (`chatRooms.joinChat` via `join_active_chats`):** Queries `ChatRepository.findChatById(chatId)` and `AccessControl.isChatParticipant(chat, userId)`. If the user is not a participant, `socket.join()` is blocked, and the server emits `chat_error` with `code: "CHAT_006"`.
  * **Group Chat Rooms (`groupRooms.joinGroup` via `room:join` / `join_active_chats`):** Queries `GroupRepository.findById(groupId)` and `AccessControl.getGroupRole(group, userId)`. If the group does not exist, the server emits `group_error` with `code: "GROUP_001"`. If the user is not an active member, `socket.join()` is blocked, and the server emits `group_error` with `code: "GROUP_002"`.
* **Event Handlers:** Incoming socket events are routed to dedicated handler files (`messageHandler.js`, `connectionHandler.js`, `disconnectHandler.js`) to keep the codebase modular.

---

## 7. Storage & Media Handling

The SAMVOX media engine is designed to handle heavy file uploads without crashing the Node.js memory heap.

* **Multer Gatekeepers:** Uploads are intercepted by `uploadMiddleware.js`. This layer strictly validates the `mimetype` (preventing malicious executables) and enforces specific file size limits depending on the route (e.g., 8MB for covers, 50MB for videos).
* **Cloudinary Streaming:** Instead of downloading a massive video into server memory and then uploading it to the cloud, the system uses stream buffers to pipe the data directly to Cloudinary on the fly, keeping server RAM usage flat.
* **Temporary File Cleanup:** In the event of a failed upload or network drop, orphaned buffer files are caught in a local `uploads/temp` directory. A daily background cron job safely purges these files to protect disk space.
* **Storage Factory Notice:** `src/storage/storageFactory.js` is deprecated and unused at runtime; uploads stream directly via `multer-storage-cloudinary` in `src/middleware/uploadMiddleware.js`, while deletions are handled asynchronously by `src/services/cloudinaryService.js` via `src/queues/mediaQueue.js`.

---

## 8. Three-Tier Maintenance Architecture

The system supports live DevOps intervention without code rollbacks or application redeployments via runtime configuration in `config/features.js` and `envConfig.js`. Maintenance responses return HTTP `503 Service Unavailable` with an RFC 7231 compliant `Retry-After` header (`900` seconds for Tier 1 global maintenance; `300` seconds for Tiers 2–3 and feature-flag blocks).

* **Tier 1 — The Global Sledgehammer (`MAINTENANCE_MODE=true`):** Intercepts *every* incoming request at the `app.js` entry point before hitting router endpoints. Used for critical database migrations or disaster recovery.
* **Tier 2 — The Module Scalpel (`MAINTENANCE_DISABLED_MODULES="uploads,chat"`):** Intercepts traffic at the route module boundary (e.g., blocking `/api/v1/uploads` or `/api/v1/chats` in `router/index.js`). Keeps non-affected features (e.g., text messaging or profile updates) 100% operational.
* **Tier 3 — The Endpoint Stethoscope (`MAINTENANCE_DISABLED_ENDPOINTS="METHOD:/api/endpoint"`):** Provides precision blocking down to individual HTTP method and path combinations. Request paths are normalized (stripping query parameters and trailing slashes) and matched against configured patterns (`METHOD:PATH`) in `maintenanceMiddleware.js`.

---

## 9. Authentication & Account Security Architecture

The Authentication Engine provides robust identity verification, token lifecycle management, and account lifecycle safeguards.

### 1. Dual-Identifier Authentication & Password Hygiene
* **Flexible Onboarding:** Users can authenticate using either their registered email address or unique username. Identifiers are lowercased and sanitized before lookup.
* **Password Hashing & Validation:** Passwords are cryptographically hashed using industry-standard salted hashing algorithms. Complexity requires 8–128 characters. During password updates, the system asserts that the new password is not identical to the current password (`AUTH_023`).

### 2. Brute-Force Defense & Account Lockout
To prevent credential stuffing and dictionary attacks:
* Failed login attempts are incremented atomically on the `User` document.
* Repeated consecutive failed attempts trigger an automatic security account lock (`lockUntil`), returning `403 Forbidden` (`AUTH_004`).
* Successful logins immediately reset `failedLoginAttempts` to 0 and clear `lockUntil`.

### 3. Multi-Purpose OTP Lifecycle (`Otp` Model)
* **Cryptographic Generation:** Generates secure 6-digit numeric verification codes constrained to the range `100000–999999` (guaranteeing non-zero leading digits) using cryptographically secure pseudorandomness (`crypto.randomInt(100000, 1000000).toString()`) with an unextendable 10-minute TTL.
* **Spam Prevention:** An automated rate-limiting cooldown per recipient blocks rapid-fire OTP resend spam (`AUTH_012`).
* **Brute-Force Guard:** The system enforces maximum verification attempt limits per OTP code before the record is permanently invalidated (`AUTH_011`).

### 4. JWT Token Pair & Token Family Theft Detection
* **Short-Lived Access Tokens:** Signed with `JWT_ACCESS_SECRET` and a 15-minute expiration window (`JWT_ACCESS_EXPIRES_IN`) to limit exposure if intercepted.
* **Rotational Refresh Tokens:** Signed with `JWT_REFRESH_SECRET` (7-day TTL via `JWT_REFRESH_EXPIRES_IN`). Each refresh rotates the refresh token and updates the `tokenFamily` hash.
* **Theft Detection & Family Revocation:** If an invalidated or reused refresh token is presented, the system detects a potential token replay attack, immediately revoking the entire `tokenFamily` and invalidating all associated hardware sessions (`AUTH_014`).
* **Token Revocation Cache:** Upon user logout or password changes, active JWT token identifiers are stored in a high-speed revocation cache for their remaining lifetime.

### 5. 30-Day Soft Deletion & Self-Healing Restoration
* **Grace Period Scheduling:** When a user requests account deletion, the system verifies their password, marks `isDeleted: true`, and sets `deletionScheduledAt` to 30 days in the future.
* **Immediate Revocation:** All active device sessions are terminated, and active caches are purged.
* **Automatic Restoration:** If the user logs back in during the 30-day window, the system automatically cancels the scheduled deletion, restores the account (`isDeleted: false`), and emits `EVENT_CONSTANTS.AUTH.ACCOUNT_RESTORED`.

---

## 10. Multi-Device Session Architecture

The Session Engine provides enterprise-grade device tracking, hardware identification, and remote session revocation across mobile, tablet, and desktop clients.

### 1. Hardware & Geolocation Fingerprinting
* **Request Context Resolution:** The `requestContextMiddleware` parses client IP, User-Agent, browser version, operating system, and geographic location (City, Country via GeoIP).
* **Device ID Binding:** The client sends an `x-device-id` header on every request. The `authMiddleware` validates that `x-device-id` matches the `deviceId` claim embedded inside the JWT payload to prevent session hijacking across different devices.

### 2. FIFO Session Eviction Policy
* **Capacity Cap:** Users are constrained to `MAX_ACTIVE_SESSIONS_PER_USER` (10 concurrent sessions).
* **Automatic Pruning:** When an 11th device logs in, the Repository automatically queries the user's active sessions, finds the least recently used session (FIFO), marks it as revoked, and purges it without failing the incoming login.

### 3. Granular Remote Revocation & Socket Severing
* **Individual Device Revocation (`DELETE /api/v1/sessions/:sessionId`):** Revokes a specific device session and emits a `session:revoked` WebSocket event to immediately sever that hardware's socket connection.
* **Revoke All Others (`DELETE /api/v1/sessions/others`):** Terminates all sessions except the requesting client's active device.
* **Panic Logout (`DELETE /api/v1/sessions`):** Wipes every active session and triggers a global disconnect across all user tabs and applications.

### 4. Trusted Hardware Registry
* Devices can be marked as trusted (`isTrustedDevice: true`), syncing the device ID to the user's trusted hardware list to bypass secondary security challenges.

---

## 11. User Engine Architecture

The User Module is the foundational system for discovery, identity management, and relationship safety within SAMVOX. It handles global presence tracking, robust search algorithms, and cross-module synchronization (ensuring user changes instantly reflect in Chats and Groups).

### 1. Robust Search & Discovery
To provide immediate and intelligent user lookups without bogging down the database, the User Engine utilizes MongoDB compound and text indexing:
* **Compound Text Indexing:** The `name` and `username` fields are indexed with specific weights. This allows the API to perform lightning-fast, case-insensitive partial searches (e.g., typing "raj" instantly yields "rajesh_r").
* **Smart Filtering:** The Service layer automatically filters out softly deleted accounts, users who have blocked the searcher, and the current user themselves from discovery algorithms (Search, Suggestions, and Recent Contacts).

### 2. Global Presence Tracking
Instead of relying on database polling to see who is online, the system employs a highly optimized, dual-layer tracking mechanism:
* **Database Layer:** Core states (`isOnline`, `presenceStatus`, `lastSeen`) are tracked within the Mongoose `User` document. This allows the backend to instantly reject socket connection loops and keep a permanent record of the user's last activity.
* **WebSocket Layer:** When a user logs in, their socket connection automatically joins the `global_presence` room. The server then emits non-blocking `user:online`, `user:offline`, and `user:presence_updated` events globally. This allows the React frontend to update the little "green dot" UI across all active chats instantaneously without issuing hundreds of HTTP requests.

### 3. Multi-Device Session Architecture
A single user can be logged into their phone, laptop, and desktop simultaneously. 
* **The Socket Registry:** The backend maps a single MongoDB `userId` to multiple distinct `socket.id` instances in a centralized memory map.
* **Connection Lifecycle Toggles:** The database is NOT pinged every time a tab is opened or closed. The backend intelligently counts the active connections for a user. It only hits the database to mark a user "Online" when their *first* device connects, and only marks them "Offline" (and updates `lastSeen`) when their *last* device disconnects. This dramatically reduces MongoDB write spam.

### 4. Relationship Safety & Trust (Block / Mute / Report)
SAMVOX prioritizes user safety by enforcing strict boundary rules at the Repository layer.
* **Blocking Mechanism:** Adding a target to the `blockedUsers` array instantly prevents that user from appearing in searches, messaging the blocker, or viewing their real-time presence status. 
* **Muting Mechanism:** Adding a target to the `mutedUsers` array is purely client-facing; it silences push notifications and socket alerts for that specific contact across all devices.
* **Automated Safety Jobs:** Reporting a user does not immediately pause their account, but instead packages the payload and fires an `eventBus` trigger, funneling the report into the `notificationQueue` for asynchronous admin review.

### 5. Single Source of Truth Caching
User profiles and metadata are aggressively cached in Redis for high performance. 
* **Abstracted Invalidation:** When a user updates their profile, changes their presence, or is banned, the Service layer does not directly manipulate cache keys. It calls `CacheService.invalidateAllUserCaches(userId)`. 
* **O(1) Purging:** The CacheService uses predefined wildcard patterns (`user:*:[userId]*`) to instantly wipe the user's profile, settings, presence, and relationship caches across the entire Redis cluster in O(1) time, ensuring no stale data leaks to connected clients.

### 6. Decoupled Account Deletion Engine (30-Day Grace Period)
To protect against accidental account loss while adhering to single responsibility rules:
* **Separation of Concerns:** Password re-verification is handled strictly by the Auth Module (`authService`). Once confirmed, Auth calls `UserService.scheduleAccountDeletion(userId)`.
* **State Mutation:** The User Engine sets `isDeleted: true`, `presenceStatus: "offline"`, `isOnline: false`, and calculates `deletionScheduledAt` (30 days from request time using `APP_CONSTANTS.USER.ACCOUNT_DELETE_GRACE_DAYS`).
* **Instant Isolation:** All active Redis caches are purged, active JWT sessions are revoked, and the account is instantly hidden from global search and friend lists. Logging back in during the 30-day window cancels the deletion request.

---

## 12. Chat Engine Architecture

The Chat Module acts as the "Unified Inbox" container, seamlessly merging both 1-on-1 direct messages and multi-user Groups into a single, standardized timeline layer.

### 1. Unified Container Pattern
Instead of forcing the frontend to query separate tables and merge timelines for direct messages and groups, the `Chat` model acts as a parent wrapper. This allows the frontend to render a single, perfectly sorted inbox regardless of the conversation type. 

### 2. Explicit Action Endpoints
Rather than passing generic boolean flags to a single update route (which risks accidental data overwrites), chat settings are strictly separated into dedicated REST endpoints (e.g., `PATCH /:chatId/pin`, `PATCH /:chatId/archive`). This adheres to strict RESTful principles and provides granular rate-limiting control.

### 3. Independent User States
Actions like archiving, muting, deleting, or clearing history are user-specific. A chat history can be completely cleared or deleted for User A, while remaining perfectly intact and accessible for User B.

---

## 13. Group Engine Architecture

The Group Module manages multi-user chat environments, complex permission states, and real-time synchronization. It extends the core Message Engine with strict Role-Based Access Control (RBAC) and a hybrid REST/WebSocket communication strategy to handle the complexities of multi-user data mutation.

### 1. Role-Based Access Control (RBAC)
Group operations are strictly guarded at the Service layer using an RBAC model. Users are categorized as Creators, Admins, or standard Members. The `AccessControl` utility intercepts requests to ensure only elevated roles can perform destructive or administrative actions (e.g., kicking members, updating permissions, promoting other admins, or transferring ownership). 

### 2. Strict Separation of Concerns (Settings vs. Metadata)
To prevent accidental UI overwrites and ensure data integrity, group updates are decoupled into two distinct API pipelines:
* **Metadata Updates (`PUT`):** Handles standard text updates (Name, Description, Avatar, Visibility).
* **Settings Updates (`PATCH`):** Dedicated exclusively to security and permissions (e.g., `allowMemberSendMessages`, `allowMemberAdd`). 

This separation is enforced from the route level all the way down to dedicated Joi validation schemas and DTO mapping functions.

### 3. Hybrid Communication Model
The module optimizes for both security and speed by splitting responsibilities between REST and WebSockets:
* **REST API for Heavy Mutations:** High-stakes actions (Promotions, Kicks, Ownership Transfers, Settings Changes) are routed through standard HTTP REST endpoints. This allows for rigorous database validation, HTTP status tracking, and error handling. Upon success, the Service layer fires an `eventBus` trigger, which the socket server intercepts to broadcast real-time updates.
* **WebSockets for Fast-Path Actions:** Low-stakes or high-frequency actions (voluntarily leaving a group, sending join requests) are sent directly over WebSockets to bypass HTTP overhead.

### 4. Real-Time UI Relays & Dynamic Room Management
To optimize server memory, users only join specific Socket.IO group rooms dynamically when they open that specific group chat screen, and leave the room when navigating away. Furthermore, the module utilizes "Non-Destructive UI Relays" (e.g., `GROUP_SETTINGS_EDITING`). These are lightweight socket events that bounce off the server to connected clients to trigger visual indicators (like "Admin is editing settings...") without ever touching the database.

### 5. WebSocket Anti-Impersonation
For actions routed directly through the "Fast-Path" Socket server (such as updating metadata or leaving a group), the server completely ignores any `userId` or `updatedBy` payload sent by the frontend client. The `groupHandler` intercepts the request and securely injects the cryptographically verified `socket.user._id` (obtained during the initial JWT socket handshake) directly into the Service layer payload, making client-side spoofing impossible.

---

## 14. Message Engine Architecture

The messaging system is designed to handle high-throughput, low-latency text and media exchanges while maintaining strict security boundaries.

### 1. O(1) Redis Caching Strategy
To ensure instantaneous chat loading, paginated message histories are cached in Redis. When a new message is sent, edited, or deleted, the system executes an O(1) cache invalidation for that specific chat room. This prevents database bottlenecking during high-traffic conversations.

### 2. IDOR Prevention & Access Control
Every message operation (fetch, edit, delete, react) is guarded by strict Insecure Direct Object Reference (IDOR) checks. The Service layer dynamically intercepts `req.user` to verify:
* The user is an active participant in the 1-on-1 chat or group.
* For edits and soft-deletes, the user is the original sender.
* For group pinning, the user has the appropriate RBAC (Role-Based Access Control) authority.

### 3. Event-Bus Decoupling
Heavy mutations (sending media, editing, deleting, reacting) are routed through the REST API for maximum reliability and HTTP status code tracking. Once the database transaction succeeds, the Service layer fires an internal `eventBus` trigger. The Socket server listens to this bus and instantly broadcasts the event to connected clients, completely decoupling the HTTP request from the WebSocket emission.

### 4. WebSocket Anti-Spoofing
For the "fast-path" pure text socket delivery, client payloads are never fully trusted. The `messageHandler.js` intercepts incoming socket events and securely overwrites the `sender` field with the cryptographically verified `socket.user.userId` obtained during the socket handshake, making sender impersonation mathematically impossible.

### 5. Asynchronous Garbage Collection
Messages deleted by users are "Soft Deleted" (`deletedForEveryone: true`) to preserve database integrity and instantly update the UI. A background Node-Cron job (`cleanupJob.js`) runs weekly using Non-Blocking I/O (`fs.promises`) to permanently hard-delete orphaned messages and temporary storage files without freezing the main Node.js event loop.

---

## 15. Settings Engine Architecture

The Settings Engine provides a highly extensible, real-time synchronized framework for managing user preferences across privacy, notifications, chat appearance, security, and data storage constraints.

### 1. Atomic Sub-Document Architecture
To prevent the "Mass Assignment" vulnerability (where a user overwrites critical DB fields they shouldn't have access to), the Settings schema is divided into distinct sub-documents (e.g., `privacy`, `notifications`, `security`). The Repository layer leverages explicit Mongoose dot-notation (e.g., `{"privacy.showOnlineStatus": "everyone"}`) to execute atomic partial updates without risking damage to sibling sections.

### 2. Self-Healing Data Retrieval
The Settings module utilizes a "Self-Healing" pattern during retrieval. If a user fetches their settings but the system detects no Mongoose document exists (common for early beta users or failed database seeders), the Service layer automatically intercepts the `null` response, creates a fresh document using `APP_CONSTANTS.DEFAULTS`, and returns it seamlessly to the frontend without failing.

### 3. Real-Time Multi-Device Synchronization
Changes made on a user's mobile device must reflect instantly on their desktop instance. 
* **Event Broadcasting:** Upon a successful REST API update, the Service layer fires specific `eventBus` hooks (e.g., `SETTINGS.PRIVACY_UPDATED`). 
* **Socket Emitting:** A dedicated `settingsEmitters.js` intercepts this bus and instantly pushes a WebSocket synchronization packet to the `user_${userId}` private room, ensuring all logged-in instances dynamically update their UI without requiring manual refreshes.

### 4. Asynchronous Data Export & GDPR Compliance
To protect against Distributed Denial of Service (DDoS) style attacks via database scraping, the GDPR Data Export system forces a strictly enforced rate limit.
* **Redis Cooldowns:** When an export is requested, a strict 24-hour TTL lock is placed in Redis. Any subsequent requests automatically throw a `429 Too Many Requests`.
* **BullMQ Processing:** Because exporting gigabytes of user chat data could freeze the Node event loop, the payload is handed entirely to `BullMQ`, which executes the process off-thread and eventually triggers an automated email notification via the `emailQueue` once the archive is prepared.

### 5. Deep Security Integration
The Settings module integrates directly with the application's central nervous system to enforce user security preferences. It manages Session Timeout limits, Login Alert preferences, and Two-Factor Authentication toggles, while dedicated session revocations are decoupled and managed entirely by the Multi-Device Session Engine.

---

## 16. Background Jobs & Garbage Collection Engine

SAMVOX relies on a dual-engine background architecture (Node-Cron and BullMQ) to perform asynchronous garbage collection, ensuring the main Node.js event loop remains free for real-time WebSocket messaging.

### 1. Daily Cron Garbage Collection (`cleanupJob.js`)
Runs automatically on a scheduled off-peak interval to maintain database health and keep storage bounds optimized:
* **Zombie Account Purge:** Hard-deletes unverified user accounts older than 24 hours along with their associated settings, sessions, OTPs, and Cloudinary media.
* **Native Database TTL Eviction:** MongoDB natively sweeps expired OTP documents (`Otp` collection) and revoked/expired device tokens (`Session` collection) via automatic database-level TTL indexes (`{ expires: 0 }`).
* **30-Day Account Deletion Execution:** Hard-deletes users whose 30-day deletion grace period has expired (`deletionScheduledAt <= new Date()`). Cascades deletes across `User`, `Settings`, `Session`, `Notification`, and `Otp` documents, and emits `EVENT_CONSTANTS.USER.PERMANENTLY_DELETED` to asynchronously purge Cloudinary avatars and banner media.
* **Non-Blocking Temp File Sweeping:** Uses asynchronous `fs.promises` to scan `uploads/temp` and unlink local buffer files older than 24 hours.

### 2. Disappearing Messages Cleanup Schedule (`cleanupJob.js`)
Runs automatically every 10 minutes (`*/10 * * * *`) via `node-cron`:
* **Expiration Sweeping:** Queries messages where `isDisappearing: true`, `expiresAt <= new Date()`, and `deletedForEveryone: false`, updating them atomically to soft-deleted status.
* **Bounded Bulk Media Queuing:** Uses `extractBulkMessagesMedia` (`src/utils/mediaExtractor.js`) to extract Cloudinary `publicId`s from expiring messages in bounded batches. Enqueues `JOBS.DELETE_BULK_MEDIA` to `MediaQueue` so Cloudinary asset destruction runs asynchronously off the main thread without bottlenecking database operations.

### 3. Weekly System Cleanup (`cleanupJob.js`)
Runs on a periodic weekly maintenance schedule:
* **Soft-Deleted & Expired Notifications Purge:** Hard-deletes soft-deleted and expired notifications older than 30 days (`APP_CONSTANTS.NOTIFICATION.RETENTION_DAYS = 30`) from MongoDB.
* **Phase 1 Soft-Delete Cleanup:** Hard-deletes messages marked `deletedForEveryone: true` that are older than 30 days.
* **Cascade Direct & Group Container Cleanup:** Hard-deletes soft-deleted `Group` and unified `Chat` containers older than 30 days, along with all associated messages matching `{ targetId: { $in: chatIds }, targetModel: "Chat" }`.

### 4. Re-Engagement & Inactivity Digest Engine (`notificationJob.js`)
Runs scheduled background processing to re-engage dormant users:
* **7-Day Inactivity Threshold:** Scans for active, verified users whose `lastSeen` was at least 7 days ago.
* **Strict Anti-Spam Cadence:** Enforces a mandatory 7-day cooldown between digest emails (`COOLDOWN_DAYS: 7`) and a hard ceiling of 4 emails per rolling 30-day window (`MAX_EMAILS_PER_MONTH: 4`, `reEngagementEmailCount`).
* **User Consent Adherence:** Respects user preferences; skipped if `settings.notifications.reEngagementEmails === false`, if the account is deactivated, or if scheduled for deletion.
* **Activity Aggregation:** Extracts the top 5 missed activity snippets and enqueues formatted digest emails to `emailQueue`.

### 5. Asynchronous BullMQ Queues (`/queues`)
Heavy tasks are offloaded to dedicated BullMQ Redis queues with exponential backoff and retry handling:
* **`EmailQueue`:** Offloads transactional emails, security alerts, data export download links, and unread notification digest emails (`notificationJob.js`).
* **`MediaQueue`:** Offloads Cloudinary file deletions (`JOBS.DELETE_MEDIA`, `JOBS.DELETE_AVATAR`, `JOBS.DELETE_GROUP_AVATAR`, `JOBS.DELETE_BULK_MEDIA`). Includes guard clauses (`if (!publicId) return;`) to safely ignore empty avatar strings without throwing Cloudinary 400 errors.
* **`NotificationQueue`:** Dispatches background push notifications (@mentions, group invites, role updates) and writes in-app notification records directly to MongoDB.
* **Local Development Mock Queue:** When Redis is disabled (`redisEnabled = false`), all queue modules fall back to in-memory execution, running database writes directly so developers can test features locally without needing a live Redis server.

---

## 17. Notification Engine Architecture

The Notification Engine is engineered as a high-throughput, multi-channel alert distribution system. It decouples event producers from transport consumers through an asynchronous event bus and BullMQ worker queue architecture.

### 1. Layered Pipeline & Separation of Concerns
Every notification flows through strict architectural boundaries:
1. **Domain Trigger:** An event is emitted anywhere in the backend (e.g., `MESSAGE.CREATED`, `GROUP.INVITE`, `AUTH.SUSPICIOUS_LOGIN`, `USER.MENTION`).
2. **Event Listener (`notificationEvents.js`):** Intercepts the domain event, formats the payload using `NotificationDTO.toCreatePayload`, and dispatches it.
3. **Queue Ingestion (`notificationQueue.js`):** Pushes to BullMQ Redis queue with automatic retries and dead-letter safety.
4. **Service Processing (`notificationService.js`):** Enforces user notification preferences, rate limits, and deduplication.
5. **Database Persistence (`notificationRepository.js`):** Persists the record to the heavily indexed `notifications` MongoDB collection.
6. **Real-Time Distribution (`notificationEmitters.js`):** Dispatches WebSocket events (`notification:new`, `notification:count_updated`) to the recipient's personal room.

### 2. Polymorphic Entity Association
Notifications use dynamic reference modeling via `targetId` (ObjectId) and `targetModel` (`enum: ["User", "Chat", "Message", "Group"]`). This polymorphic design enables:
* Deep linking directly to conversational contexts, messages, or administrative group requests.
* Cascading soft-delete and purge workflows when parent entities (e.g. a deleted chat or group) are permanently cleared.

### 3. Anti-Spam Burst Throttling & Deduplication
To prevent notification storms from rapid-fire actions (such as a flurry of chat messages or repeated invites):
* **`groupKey` Aggregation:** Rapid notifications share a computed grouping key.
* **Throttling Window:** The system enforces `APP_CONSTANTS.NOTIFICATION.DUPLICATE_THROTTLE_SECONDS` (60s). Subsequent burst events update existing notifications or coalesce into digest counters rather than generating duplicate inbox alerts.

### 4. Distributed Idempotency
To prevent double-sends on worker retries or concurrent dispatches across cluster instances:
* Each notification can be assigned an `idempotencyKey`.
* Enforced via a sparse, unique database index (`{ idempotencyKey: 1 }`). If a retry occurs, duplicate inserts fail gracefully without duplicate client alerts.

### 5. Multi-Tier MongoDB Index Strategy (8 Indexes)
The `notifications` collection is optimized with eight specialized compound and TTL indexes:
1. **Inbox Feed Index:** `{ recipientId: 1, isDeleted: 1, createdAt: -1 }` (Optimizes paginated chronological feed excluding soft-deleted items).
2. **Unread Badge Index:** `{ recipientId: 1, isRead: 1, isDeleted: 1 }` (Optimizes real-time unread badge counts).
3. **Category Tab Index:** `{ recipientId: 1, category: 1, isDeleted: 1, createdAt: -1 }` (Optimizes filtering by CHAT, GROUP, SECURITY, etc.).
4. **Deduplication Throttle Index:** `{ recipientId: 1, groupKey: 1, createdAt: -1 }` (Enables rapid burst lookups).
5. **Polymorphic Entity Index:** `{ targetId: 1, targetModel: 1, isDeleted: 1 }` (Sparse; optimizes target cascade cleanups).
6. **Native Dynamic TTL Index:** `{ expiresAt: 1 }` with `expireAfterSeconds: 0` (Native MongoDB daemon automatic eviction).
7. **Idempotency Key Index:** `{ idempotencyKey: 1 }` (Unique, sparse index).
8. **Delivery Queue Index:** `{ isDelivered: 1, channels: 1, createdAt: 1 }` (Optimizes push delivery queues).

### 6. Cache-Aside Invalidation Architecture
The `CacheService` maintains Redis keys for high-frequency notification reads:
* `notification:unread_count:${userId}:${category}`: Cached unread counter.
* `notification:list:${userId}:cat:${category}:p:${page}:l:${limit}`: Cached paginated feed.
* `notification:breakdown:${userId}`: Cached per-category badge counters.
* **Atomic Invalidation:** Any mutation (creating a notification, marking read, batch mark-read, soft-delete, or clear-all) atomically invalidates all pattern-matched cache keys (`notification:list:${userId}:*` and `notification:unread_count:${userId}:*`).

### 7. Non-Destructive Soft-Delete & Retention Lifecycle
To provide responsive UX and prevent accidental data loss:
* Single or batch deletions set `isDeleted: true`, `status: "DELETED"`, and `deletedAt = new Date()`.
* Deleted notifications are instantly excluded from active queries via `{ isDeleted: false }` query filters.
* The weekly garbage collection cron (`cleanupJob.js`) purges soft-deleted and expired records after 30 days (`APP_CONSTANTS.NOTIFICATION.RETENTION_DAYS`).

---

## 18. Logging Architecture

The SAMVOX logging subsystem combines structured application-level event logging with HTTP access logging:

* **Winston Structured Logger (`loggerConfig.js`):** Provides standardized logging levels (`error`, `warn`, `info`, `http`, `debug`). Formats logs with timestamps, log levels, and contextual metadata.
* **Request Correlation (`requestContextMiddleware.js`):** Attaches a unique UUID (`req.id`) to every incoming HTTP request and binds it to log entries for end-to-end distributed tracing.
* **Morgan HTTP Request Logger (`morganMiddleware.js`):** Streams HTTP traffic through Winston. Configured to automatically skip `/health` polling requests to prevent log volume saturation from container health checks and load balancers.
* **Dual Log Destinations:**
  * **Console Transport:** Outputs colorized, human-readable log formats in development, and structured JSON in production.
  * **File Transports:** Writes operational logs to local file streams:
    * `logs/combined.log`: Captures all log events (`info`, `http`, `warn`, `error`).
    * `logs/error.log`: Isolates high-severity events (`error`, `warn`) and unhandled exception stack traces.
* **Operational Persistence Notice:** In ephemeral container runtimes (Docker, Kubernetes, Render), local disk writes to `logs/` do not persist across container restarts unless mapped to persistent storage volumes or exported to an external log aggregation service via stdout/stderr.

---

## 19. Testing Architecture

The backend implements automated testing using **Jest** and **Supertest** to ensure code reliability, security enforcement, and regression protection:

* **Suite Organization:** The `tests/` directory contains **34 test files** (**28 unit** suites in `tests/unit/`, **3 integration** suites in `tests/integration/`, and **3 socket** suites in `tests/socket/`).
* **Test Categorization:**
  * **Unit Tests (`tests/unit/`):** Target isolated business logic across Repositories, Services, DTOs, Mappers, Permissions, Queue Workers, and Socket Handlers without external network dependencies.
  * **Integration Tests (`tests/integration/`):** Exercise the full Express HTTP pipeline across authentication, session management, CSRF enforcement, user relationships, chat containers, group operations, messaging, file uploads, settings, notifications, and health endpoints.
  * **Socket Integration Tests (`tests/socket/`):** Test live client-server WebSockets over real TCP connections, handshake token validation, anti-BOLA room authorization, real-time typing indicators, direct user notifications, and disconnect presence teardown.
* **Isolated Testing Environment (`tests/setup.js`):**
  * Employs an in-memory MongoDB server (`mongodb-memory-server`) to isolate database writes during test execution without altering production or development databases.
  * Mocks external service boundaries (Cloudinary streaming, Redis cache, SMTP mailers) to ensure fast, deterministic, and repeatable test runs.