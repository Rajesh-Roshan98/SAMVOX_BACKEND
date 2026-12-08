# SAMVOX Backend — Production Deployment Guide

> **SAMVOX** (*Samvaad* + *Vox*) — *Where Conversations Connect.*

This document outlines the infrastructure requirements, environment configurations, and deployment procedures for launching the Real-Time Chat Backend into a production environment.

## Table of Contents
1. [Infrastructure Requirements](#1-infrastructure-requirements)
2. [Environment Variables Configuration](#2-environment-variables-configuration)
3. [Production Boot Sequence](#3-production-boot-sequence)
4. [Security & Network Considerations](#4-security--network-considerations)
5. [Operations & Live Maintenance](#5-operations--live-maintenance)
6. [Graceful Shutdown (Kubernetes / Docker)](#6-graceful-shutdown-kubernetes--docker)

---

## 1. Infrastructure Requirements

To successfully run this application in production, your hosting environment must provide or connect to the following external services:

* **Node.js Runtime:** Version 18.x or higher is supported; Node.js 20 Alpine (`node:20-alpine`) serves as the official Docker production container baseline.
* **MongoDB:** A managed database cluster (e.g., MongoDB Atlas) for persistent data storage. Requires `DB_URL` environment variable at runtime.
* **Redis Server:** Required for rate limiting (`rate-limit-redis`), queue management (`bullmq`), and socket synchronization.
* **Cloudinary:** For handling media storage and delivery (Profile avatars, chat attachments).
* **SMTP Server:** For dispatching transactional emails (e.g., Gmail SMTP, SendGrid, Amazon SES).

---

## 2. Environment Variables Configuration

In your production environment (e.g., Render Dashboard, Heroku Config Vars, or AWS Parameter Store), you must set the following environment variables. **Do not commit these values to version control.**

### Core & Network
| Variable | Description | Example / Production Value |
| :--- | :--- | :--- |
| `NODE_ENV` | Sets the application environment. | `production` |
| `PORT` | The port the server will bind to (Validated as integer). | `5000` (Often auto-assigned by host) |
| `CLIENT_URL` | The exact URL(s) of the production frontend for CORS. **Strictly required in production**; missing `CLIENT_URL` in production triggers immediate fail-fast termination. | `https://your-frontend-domain.com` |
| `SERVER_URL` | Public backend base URL used to construct OAuth redirect URIs and prevent Host-header poisoning. **Required** by `validateEnv.js`. | `https://your-backend-domain.com` |
| `STORAGE_PROVIDER` | Strategy for media storage (`cloudinary` or `local`). | `cloudinary` |

### Application Feature Flags & Maintenance
| Variable | Description | Example / Production Value |
| :--- | :--- | :--- |
| `MAINTENANCE_MODE` | Tier 1: Master switch to lock down the entire application (returns 503). | `false` |
| `MAINTENANCE_DISABLED_MODULES` | Tier 2: Comma-separated modules to block (e.g., `uploads,chat`). | `uploads,chat` |
| `MAINTENANCE_DISABLED_ENDPOINTS` | Tier 3: Granular `METHOD:/path` list to block (e.g., `GET:/api/...`). | `METHOD:/api/endpoint` |
| `ENABLE_CACHE` | Master flag to toggle Redis cache utilization. | `true` |
| `ENABLE_EMAILS` | Master flag to enable transactional SMTP email queues. | `true` |
| `ENABLE_EMAIL_VERIFICATION` | Toggle email verification enforcement. | `true` |
| `ENABLE_PUSH_NOTIFICATIONS` | Toggle push notification queue dispatch. | `false` |
| `ENABLE_2FA` | Feature flag to toggle Two-Factor Authentication endpoints. | `false` |
| `ENABLE_OAUTH` | Feature flag to toggle Google and GitHub social logins. | `false` |

### Databases & Cache
| Variable | Description | Example / Production Value |
| :--- | :--- | :--- |
| `DB_URL` | **Required Runtime Variable:** The MongoDB connection URI consumed by `envConfig.js` and `dbConnect.js`. | `mongodb+srv://<db_user>:<db_password>@<db_cluster>.mongodb.net/<database_name>` |
| `REDIS_URL` | The connection string for production Redis. | `rediss://<user>:<password>@<redis_host>:<port>` |
| `USE_REDIS` | Toggles Redis connection logic (`true`/`false`). | `true` |

> [!WARNING]
> **Environment Variable Naming Discrepancy (`docker-compose.yml`):**  
> The active application runtime (`src/config/envConfig.js`, `src/config/validateEnv.js`, and `src/config/dbConnect.js`) and `.env.example` strictly require and consume **`DB_URL`**.  
> However, `docker-compose.yml` currently sets **`MONGO_URI`** for the API container.  
> When configuring production hosting or Docker Compose overrides, operators MUST ensure that **`DB_URL`** is explicitly defined and populated with the valid MongoDB connection string; otherwise runtime validation fails immediately on startup (`Missing required environment variables: [DB_URL]`).

### Security & Cryptography
| Variable | Description | Example / Production Value |
| :--- | :--- | :--- |
| `JWT_ACCESS_SECRET` | Secret for signing short-lived access tokens (Min 32 chars in production). | *(64+ char random string)* |
| `JWT_REFRESH_SECRET` | Secret for signing long-lived refresh tokens (Min 32 chars in production). | *(64+ char random string)* |
| `JWT_ACCESS_EXPIRES_IN` | Token lifespan for access JWT. | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Token lifespan for refresh JWT. | `7d` |
| `ENCRYPTION_KEY` | AES-256-GCM Key (Must be **exactly** 64 hex characters / 32 bytes). | *(Generate via `crypto.randomBytes(32).toString('hex')`)* |
| `CSRF_HMAC_SECRET` | Dedicated secret for HMAC-SHA256 signing of double-submit CSRF tokens (Min 32 chars in production). | *(64+ char random string)* |

### External Services (Cloudinary, SMTP & Social OAuth)
| Variable | Description |
| :--- | :--- |
| `CLOUDINARY_*` | Your Cloudinary `CLOUD_NAME`, `API_KEY`, and `API_SECRET`. |
| `SMTP_*` | Your SMTP `HOST`, `PORT`, `USER`, and `PASS` (App Password). |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 credentials (required when `ENABLE_OAUTH=true`). |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth credentials (required when `ENABLE_OAUTH=true`). |
| `OAUTH_REDIRECT_URI` | Optional explicit OAuth callback override (defaults to `${SERVER_URL}/api/v1/auth/google/callback`). |

---

## 3. Production Boot Sequence

This application relies on a strict startup sequence to prevent dropped requests and data corruption. 

### Start Command
In production, the application must be started using the standard Node.js runtime, not the development monitor (`nodemon`).
Ensure your hosting provider is configured to run:
```bash
npm run start
```

### Boot Order
Upon starting, the server executes the following sequence:

1. **Environment Validation (`validateEnv.js`):** Performs fail-fast validation on `envConfig.js` (validating required keys, integer ports, production JWT/CSRF secret lengths $\ge 32$ chars, AES-256 key dimensions, and endpoint string formats). If validation fails, the process exits immediately (`process.exit(1)`).
2. **Infrastructure Connections:** Establishes connections to MongoDB (`dbConnect.js`) and Redis (`redisClient.js`).
3. **Database Index Synchronization (`database/indexes/index.js`):** Builds and synchronizes all collection indexes (Users, Auth, Sessions, OTPs, Chats, Groups, Messages, Settings, Notifications) sequentially to prevent database locking.
4. **Event-Driven Architecture Bootstrap (`events/index.js`):** Attaches all internal EventBus listeners (Auth, Sessions, Users, Settings, Chats, Groups, Notifications).
5. **Scheduled Background Jobs (`jobs/index.js`):** Starts Node-Cron background workers for daily/weekly garbage collection and notification digests.
6. **Socket Initialization (`socketServer.js`):** Attaches `Socket.io` with authentication middleware, session verification, and connection rate limiters.
7. **Traffic Acceptance:** Starts the HTTP server listener to accept incoming REST and WebSocket traffic.

---

## 4. Security & Network Considerations

* **CORS Strictness & Production Fail-Fast:** The `CLIENT_URL` environment variable must perfectly match your production frontend URL (including `https://`). In production (`NODE_ENV === "production"`), `corsConfig.js` strictly requires `CLIENT_URL` to be defined. If missing in production, the server intentionally throws a fatal startup error rather than insecurely falling back to `localhost`.
* **Trust Proxy (`app.set("trust proxy", 1)`):** Enabled in `app.js` to securely parse the real client IP address from `x-forwarded-for` headers when deployed behind reverse proxies or load balancers (Cloudflare, AWS ALB, Render). This ensures IP-based rate limiting, geo-location (`geoip-lite`), and security logging remain accurate.
* **CSRF Double-Submit Protection (`csrf.js`):**
  * State-changing requests (`POST`, `PATCH`, `PUT`, `DELETE`) require an `x-csrf-token` header that matches the signed cookie.
  * In production, cookies use the `__Host-` prefix (`__Host-XSRF-TOKEN`) with `SameSite=None`, `Secure=true`, `HttpOnly=false`, and `Path=/` to support cross-origin SPA clients (in development, `XSRF-TOKEN` with `SameSite=Lax`).
  * Protects against cross-origin forgery via Origin/Referer header verification, W3C `Sec-Fetch-Site` validation, and cryptographic session binding (`enforceSessionBinding`).
* **Payload Limits:** The server is configured via Express to accept JSON and Form Data payloads up to `10mb`. File uploads exceeding Multer/application limits are rejected with `413 Payload Too Large`.
* **Secure HTTP Headers:** Managed automatically via `helmet` across all responses.

---

## 5. Operations & Live Maintenance

This architecture includes a 3-tier maintenance control system along with automated background workers for database garbage collection and notification dispatching. All maintenance responses return HTTP `503 Service Unavailable` with `errorCode: "SYS_001"` and an RFC 7231 compliant `Retry-After` header (`900` seconds for Tier 1 global maintenance; `300` seconds for Tiers 2–3).

* **Tier 1 — Global Lockdown (The Sledgehammer):** Set `MAINTENANCE_MODE=true` in your hosting environment. All incoming HTTP traffic is immediately intercepted at `app.js`.
* **Tier 2 — Module Scalpel:** Set `MAINTENANCE_DISABLED_MODULES="uploads,chat,notifications"`. Intercepts requests at module route boundaries in `router/index.js` while keeping unaffected features 100% operational.
* **Tier 3 — Endpoint Stethoscope:** Set `MAINTENANCE_DISABLED_ENDPOINTS="METHOD:/api/endpoint"`. Provides precision blocking down to specific method and path combinations. Request paths are normalized by stripping query parameters and trailing slashes before matching.

### Active Background Processes
* **Daily Database Cleanup (`cleanupJob.js`):** Runs automated off-peak maintenance executing the 30-day account deletion purge for expired accounts, sweeps zombie unverified accounts, clears expired OTPs/sessions, and cleans temporary uploads.
* **Weekly Storage & Notification Purge (`cleanupJob.js`):** Runs periodic off-peak maintenance to hard-delete soft-deleted messages, group containers, and soft-deleted/expired notifications older than 30 days (`RETENTION_DAYS = 30`).
* **Unread Digest & Re-Engagement Emailer (`notificationJob.js`):** Scheduled background scanner for offline users with unread messages that executes the 7-day inactivity re-engagement digest pipeline (enforces 7-day cooldowns, 4-email monthly limits, and user consent toggles).
* **BullMQ Queue Workers:** Background processes for `EmailQueue` (transactional & digest emails), `MediaQueue` (Cloudinary file purges), and `NotificationQueue` (asynchronous push notifications, in-app DB writes, and multi-channel delivery).

### Logging Architecture & Persistence Considerations
The server writes structured Winston and Morgan application logs to both standard console output and local log files:
* **Combined Log:** `logs/combined.log` (records all HTTP requests and operational events)
* **Error Log:** `logs/error.log` (records `error` and `warn` events, stack traces, and unhandled exceptions)

> [!NOTE]
> **Operational Log Persistence:**  
> In containerized deployments (Docker, Kubernetes, Render), local disk storage is ephemeral. File writes to `logs/combined.log` and `logs/error.log` will not persist across container redeployments or scale-down events unless attached to a persistent volume or shipped to an external log aggregation provider (such as Datadog, AWS CloudWatch, or Papertrail) via stdout/stderr ingestion.

---

## 6. Graceful Shutdown (Kubernetes / Docker)

This server is built to handle `SIGINT` (Ctrl+C) and `SIGTERM` (Platform scale-down/rolling update) signals gracefully.

When a shutdown signal is received, the server will:

1. **Set Shutdown Failsafe:** Arms an unreferenced 2-second timer (`forceExitTimer`). If active hanging sockets or unfulfilled operations block the shutdown loop, the process terminates immediately with `SIGKILL` to prevent stalling container deployments.
2. **Stop Ingress:** Stops accepting new incoming HTTP and WebSocket connections.
3. **Flush & Disconnect Cache:** Closes active Redis queue connections and client pools cleanly via `disconnectRedis()`.
4. **Release Database Pools:** Closes active MongoDB connection pools (`mongoose.connection.close()`) to avoid orphaned connections on the cluster.
5. **Close HTTP Server:** Closes the server instance and exits cleanly with code `0`.

This guarantees that ongoing database writes and BullMQ queue jobs complete safely during platform deployments and horizontal auto-scaling events.