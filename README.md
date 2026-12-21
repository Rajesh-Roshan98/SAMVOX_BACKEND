# SAMVOX Backend

> **SAMVOX** (*Samvaad* + *Vox*) — *Where Conversations Connect.*

The backend and server-side platform for the **SAMVOX** real-time communication application. Built on Node.js and Express, SAMVOX Backend delivers secure, low-latency one-to-one and group messaging, multi-device session management, media pipelines, asynchronous task queues, and real-time event broadcasting.

> 💡 **Looking for the client application?**  
> - **Frontend Repository:** [SAMVOX_FRONTEND](https://github.com/Rajesh-Roshan98/SAMVOX_FRONTEND)  
> - **Live App URL:** [https://samvox.vercel.app](https://samvox.vercel.app)

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
  - [Authentication & Sessions](#authentication--sessions)
  - [Messaging & Groups](#messaging--groups)
  - [Real-Time Communication](#real-time-communication)
  - [Media Processing](#media-processing)
  - [Notifications](#notifications)
  - [Security Architecture](#security-architecture)
- [Technology Stack](#technology-stack)
- [High-Level Architecture](#high-level-architecture)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation and Local Development](#installation-and-local-development)
- [Environment Configuration](#environment-configuration)
- [NPM Scripts](#npm-scripts)
- [API Documentation](#api-documentation)
- [Real-Time / Socket.IO](#real-time--socketio)
- [Security Controls](#security-controls)
- [Testing](#testing)
- [Deployment](#deployment)
- [Documentation Index](#documentation-index)
- [Development Notes](#development-notes)

---

## Project Overview

SAMVOX Backend powers modern real-time communication by providing:
- **Resilient REST APIs** for user authentication, profile management, conversations, groups, sessions, and system configuration.
- **WebSocket Engine** powered by Socket.IO for instant message delivery, presence tracking, typing indicators, and read receipts.
- **Multi-Device Session Orchestration** tracking active logins per device with remote revocation capabilities.
- **Asynchronous Task Queuing** using BullMQ and Redis for background media cleanup and transactional email notifications.
- **Multi-Tiered Security** enforcing strict CORS validation, double-submit cookie CSRF protection, rate limiting, and database-backed room authorization.

---

## Key Features

### Authentication & Sessions
- **JWT Authentication:** Dual-token strategy with short-lived access tokens and rotatable refresh tokens bound to hardware device IDs.
- **Email Verification & OTP Flows:** 6-digit numeric OTP generation and verification for registration and password resets.
- **Multi-Device Session Management:** Concurrent multi-device tracking with IP, User-Agent, and GeoIP metadata inspection.
- **Session Revocation:** Individual device logout and immediate "logout from all devices" panic button.
- **Account Lifecycle:** User profile updates and 30-day scheduled account soft-deletion with automatic cleanup.

### Messaging & Groups
- **Direct & Group Conversations:** Robust one-to-one messaging and group chat rooms with role-based member permissions (admin/member).
- **Message Lifecycle:** Real-time dispatch, delivery tracking, read/seen statuses, and message history pagination.
- **Disappearing Messages:** Automated background retention cleanup jobs purging expired messages.
- **Mutual Groups:** Discovery query to identify shared groups between users.

### Real-Time Communication
- **Socket.IO Engine:** Persistent bidirectional WebSocket communication with automatic reconnection support.
- **Presence & Online Status:** Distributed online/offline status tracking with transient heartbeat expiration.
- **Typing Indicators:** Low-latency typing start and stop broadcasts scoped to active rooms.
- **BOLA Room Authorization:** Database-backed membership verification preventing unauthorized users from subscribing to private conversation rooms.

### Media Processing
- **Cloudinary Integration:** Cloud-based media storage with multipart form streaming for avatars and attachments.
- **File Validation:** Strict MIME-type checking and file size limits.
- **Local Fallback:** Configurable local filesystem storage provider for testing and development.
- **Bulk Cleanup Queue:** Asynchronous BullMQ background worker for purging orphaned Cloudinary assets.

### Notifications
- **In-App Notifications:** Real-time push delivery over WebSockets for new messages, group events, and account alerts.
- **Category Unread Aggregation:** Real-time unread notification counting broken down by category.
- **Email Delivery:** Asynchronous transactional email dispatching via Nodemailer and BullMQ.

### Security Architecture
- **Fail-Fast Configuration:** Immediate server boot rejection if critical security variables (`CLIENT_URL`, `JWT_ACCESS_SECRET`, etc.) are missing.
- **CSRF Protection:** Double-submit HMAC cookie verification on all state-changing HTTP requests.
- **Tiered Rate Limiting:** Granular rate limits per route category (auth, upload, messaging, general) backed by Redis with in-memory fallback.
- **Payload Validation:** Schema-enforced request body, param, and query validation via Joi.

---

## Technology Stack

The technology stack and verified dependency versions from the project:

| Category | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Runtime** | Node.js | `>= 18.x` (Baseline: `20-alpine`) | Server execution environment |
| **Framework** | Express | `^5.2.1` | REST API routing and middleware pipeline |
| **Database** | MongoDB / Mongoose | `^9.7.1` | Primary document database and ODM |
| **Cache & Broker**| Redis (`ioredis` / `redis`) | `^5.11.1` / `^6.0.0` | Caching, session store, and queue backend |
| **Real-Time** | Socket.IO | `^4.8.3` | Bidirectional WebSocket communication |
| **Background Queues** | BullMQ | `^5.79.1` | Asynchronous job queues and workers |
| **Task Scheduling**| node-cron | `^4.6.0` | Scheduled database garbage collection |
| **Storage** | Cloudinary | `^2.10.0` | Cloud media hosting and transformation |
| **Uploads** | Multer | `^2.2.0` | Multipart form data processing |
| **Security** | Helmet / CORS / bcryptjs | `^8.2.0` / `^2.8.6` / `^3.0.3` | Header security, origin control, password hashing |
| **Tokens** | jsonwebtoken | `^9.0.3` | Cryptographic JWT signing and verification |
| **Validation** | Joi | `^18.2.3` | Request payload schema validation |
| **Rate Limiting**| express-rate-limit | `^8.5.2` | Route-level request rate limiting |
| **Logging** | Winston / Morgan | `^3.19.0` / `^1.11.0` | Structured file and console logging |
| **Email** | Nodemailer | `^10.6.4` | SMTP transactional email transport |
| **Testing** | Jest / Supertest | `^29.7.0` / `^6.3.3` | Test runner, assertions, and HTTP mocking |

---

## High-Level Architecture

SAMVOX Backend follows a strict **Layered (N-Tier) Architecture** with an **Event-Driven processing model**:

```text
HTTP Request / WebSocket
       │
       ▼
┌────────────────────────────────────────────────────────┐
│  Middleware & Security Layer                          │
│  - Helmet, Fail-Fast CORS, Context & GeoIP Tracer      │
│  - CSRF Double-Submit Verification, Rate Limiters      │
│  - JWT & Device Identity Authentication                │
└───────────────────────┬────────────────────────────────┘
                        │
                        ▼
┌────────────────────────────────────────────────────────┐
│  Routes & Controllers                                  │
│  - Schema Validation (Joi)                             │
│  - Request Parameter Extraction                        │
└───────────────────────┬────────────────────────────────┘
                        │
                        ▼
┌────────────────────────────────────────────────────────┐
│  Services (Business Logic Layer)                       │
│  - Permission Checks, Lifecycle Orchestration          │
│  - Event Emission (EventBus)                           │
└───────────┬───────────────────────────┬────────────────┘
            │                           │
            ▼                           ▼
┌───────────────────────┐   ┌────────────────────────────┐
│ Repositories (Data)   │   │ Supporting Subsystems      │
│ - Mongoose Queries    │   │ - Redis Cache Layer        │
│ - Document Mutation   │   │ - BullMQ Background Queues │
│ - Lean Projections    │   │ - Cloudinary File Storage  │
└───────────┬───────────┘   │ - Scheduled Cron Cleanups  │
            │               │ - Socket Emitters          │
            ▼               └────────────────────────────┘
┌───────────────────────┐
│ MongoDB Database      │
└───────────────────────┘
```

> For the comprehensive architectural deep dive, see [docs/architecture.md](docs/architecture.md).

---

## Project Structure

```text
samvox_backend/
├── docs/                      # Architectural specs, API docs, deployment guides
│   ├── api.docs.md            # REST API reference and error codes
│   ├── architecture.md        # Comprehensive system design
│   ├── deployment.md          # Production infrastructure & deployment guide
│   ├── socket.docs.md         # WebSocket architecture and event dictionary
│   └── swagger.js             # OpenAPI 3.0.0 specification
├── src/
│   ├── cache/                 # Redis connection client and cache service
│   ├── config/                # Environment validation, database & logger config
│   ├── constants/             # Centralized error codes, event names, and limits
│   ├── controllers/           # HTTP request handlers
│   ├── database/              # DB connection, index initialization, seed scripts
│   ├── dto/                   # Data Transfer Object schemas
│   ├── email/                 # Nodemailer transport, templates, and email service
│   ├── events/                # Internal EventBus listeners and emitters
│   ├── jobs/                  # Scheduled cron jobs (retention, account cleanup)
│   ├── mappers/               # Data transformation and payload sanitizers
│   ├── middleware/            # Auth, rate limiting, error handling, logging
│   ├── models/                # Mongoose database models
│   ├── permissions/           # Group and chat authorization checks
│   ├── queues/                # BullMQ queues and workers (email, bulk media)
│   ├── repositories/          # Database query abstraction layer
│   ├── routes/                # Versioned Express route definitions (/api/v1)
│   ├── security/              # CSRF protection and cryptographic utilities
│   ├── services/              # Core application business logic
│   ├── socket/                # Socket.IO server, rooms, handlers, and emitters
│   ├── storage/               # Cloudinary and local storage factory
│   ├── utils/                 # Standardized ApiResponse, ApiError, and helpers
│   ├── validations/           # Joi input validation schemas
│   ├── app.js                 # Express application configuration & middleware
│   └── server.js              # Server entry point & graceful shutdown hooks
├── tests/
│   ├── integration/           # End-to-end HTTP integration test suites
│   ├── setup/                 # Test harness mocks (Redis, Cloudinary, SMTP)
│   ├── socket/                # WebSocket event test suites
│   ├── unit/                  # Unit tests for services, utilities, repositories
│   └── setup.js               # Jest environment boot with in-memory MongoDB
├── Dockerfile                 # Multi-stage production container definition
├── docker-compose.yml         # Local development stack (App, Mongo, Redis)
├── jest.config.js             # Jest test runner configuration
├── package.json               # Dependencies and scripts
└── render.yaml                # Cloud deployment blueprint
```

---

## Prerequisites

Before running the backend, ensure your environment has:

- **Node.js:** `v18.x` or higher (Official Docker container baseline: `node:20-alpine`)
- **npm:** `v9.x` or higher
- **MongoDB:** `v6.0+` local instance or MongoDB Atlas cluster
- **Redis:** `v7.0+` local instance or managed cloud Redis
- **Cloudinary Account:** Required for cloud media uploads (profile photos, group avatars)
- **SMTP Server:** Required for outgoing email delivery (e.g. Gmail App Password, SendGrid, Amazon SES)
- **Docker & Docker Compose:** *(Optional)* For running the containerized stack locally

---

## Installation and Local Development

### 1. Clone the Repository
```bash
git clone https://github.com/Rajesh-Roshan98/SAMVOX_BACKEND.git
cd SAMVOX_BACKEND
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy the provided environment template and populate your local values:
```bash
cp .env.example .env
```
*(See [Environment Configuration](#environment-configuration) for variable requirements.)*

### 4. Seed Initial Data (Optional)
To seed initial test users and configuration into the database:
```bash
npm run seed
```

### 5. Run the Application

#### Option A: Local Development with Hot Reloading
Ensure local MongoDB and Redis instances are running, then execute:
```bash
npm run dev
```

#### Option B: Production Mode
```bash
npm start
```

#### Option C: Run via Docker Compose
Build and run the entire stack (API, MongoDB, Redis) in isolated containers:
```bash
docker-compose up -d --build
```
The API server will be accessible at `http://localhost:5000`.

---

## Environment Configuration

The application validates required environment variables at startup via `src/config/validateEnv.js`. If critical variables are missing in production, the server terminates immediately to prevent insecure operation.

Key configuration categories defined in `.env.example`:

| Category | Variable | Description |
| :--- | :--- | :--- |
| **Core Server** | `PORT` | Listening port (Default: `5000`) |
| | `NODE_ENV` | Environment mode (`development` / `production` / `test`) |
| | `CLIENT_URL` | Frontend origin(s) for CORS policy (Required in production) |
| | `SERVER_URL` | Public backend base URL used for OAuth redirect URIs (Required) |
| **Databases** | `DB_URL` | MongoDB connection URI consumed at runtime |
| | `REDIS_URL` | Redis connection URL |
| | `USE_REDIS` | Toggle Redis connection (`true` / `false`) |
| **Security** | `JWT_ACCESS_SECRET` | Secret key for signing short-lived access tokens |
| | `JWT_REFRESH_SECRET`| Secret key for signing rotatable refresh tokens |
| | `JWT_ACCESS_EXPIRES_IN` | Access token lifespan (e.g. `15m`) |
| | `JWT_REFRESH_EXPIRES_IN`| Refresh token lifespan (e.g. `7d`) |
| | `ENCRYPTION_KEY` | 64-character hex key (32 bytes) for AES-256-GCM encryption |
| | `CSRF_HMAC_SECRET` | Secret key for HMAC-signed CSRF tokens |
| **Storage** | `STORAGE_PROVIDER` | Media storage engine (`cloudinary` or `local`) |
| | `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud account name |
| | `CLOUDINARY_API_KEY` | Cloudinary access API key |
| | `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| **Email** | `SMTP_HOST` / `SMTP_PORT`| SMTP server host and port |
| | `SMTP_USER` / `SMTP_PASS`| SMTP authentication credentials |
| | `FROM_EMAIL` / `FROM_NAME`| Sender identity for outgoing emails |
| **Feature Flags** | `ENABLE_CACHE` | Master toggle for Redis query caching |
| | `ENABLE_EMAILS` | Master toggle for email dispatch queues |
| | `ENABLE_EMAIL_VERIFICATION` | Toggle email verification enforcement |
| | `ENABLE_PUSH_NOTIFICATIONS` | Toggle push notification queue dispatch |
| | `ENABLE_2FA` | Toggle Two-Factor Authentication endpoints |
| | `ENABLE_OAUTH` | Toggle Google and GitHub OAuth endpoints |
| | `MAINTENANCE_MODE` | Tier 1 global maintenance switch (`503` status) |
| | `MAINTENANCE_DISABLED_MODULES` | Tier 2 comma-separated module blocklist |
| | `MAINTENANCE_DISABLED_ENDPOINTS` | Tier 3 `METHOD:/path` endpoint blocklist |
| **Social OAuth** | `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 credentials (when `ENABLE_OAUTH=true`) |
| | `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth credentials (when `ENABLE_OAUTH=true`) |
| | `OAUTH_REDIRECT_URI` | Optional explicit OAuth callback URL override |

> [!CAUTION]
> Never commit actual `.env` files or credentials to version control. Always store production secrets in secure key vaults or hosting provider environment variable managers.

---

## NPM Scripts

The following scripts are defined in `package.json`:

| Script | Command | Description |
| :--- | :--- | :--- |
| `npm run dev` | `nodemon` | Starts the server in development mode with automatic restarts on code changes. |
| `npm start` | `node src/server.js` | Boots the application server directly for production environments. |
| `npm test` | `jest` | Executes the automated test suite across unit, integration, and socket tests. |
| `npm run seed` | `node src/database/seed/seedData.js` | Runs the database seeding script to populate default data. |

---

## API Documentation

SAMVOX Backend exposes a versioned REST API mounted under `/api/v1`.

### Core Endpoints Overview

- **Health Check:** `GET /health` — Public status check endpoint for load balancers.
- **Client Config:** `GET /api/v1/config/client` — Public operational constants, upload limits, and socket event dictionary.
- **CSRF Token:** `GET /api/v1/csrf-token` — Public bootstrap endpoint to retrieve an initial CSRF token.
- **Authentication:** `/api/v1/auth` — Registration, OTP verification, login, refresh token, password reset, logout, step-up identity verification, OAuth (Google/GitHub), and 2FA management.
- **Users:** `/api/v1/users` — User search, directory lookup, saved contacts, presence, safety actions (block/mute/report), and E2EE public key & encrypted key-backup storage.
- **Profiles:** `/api/v1/profile` — Authenticated user profile updates and status management.
- **Direct Chats:** `/api/v1/chats` — Conversation initialization, message retrieval, and chat listing.
- **Groups:** `/api/v1/groups` — Group creation, member administration, invite preview/join, E2EE group room keys, and mutual group discovery.
- **Messages:** `/api/v1/messages` — Message dispatch, message deletion, and status updates.
- **Media Uploads:** `/api/v1/uploads` — Single, multi-file, and E2EE encrypted binary media uploads for avatars and chat attachments.
- **Sessions:** `/api/v1/sessions` — Active device inspection and session revocation.
- **Settings:** `/api/v1/settings` — User preferences, privacy settings, and notification configurations.
- **Notifications:** `/api/v1/notifications` — In-app notification listing, mark-as-read, and unread counts.
- **Contacts:** `/api/v1/contacts` — Public Contact Us inquiry submission with rate limiting and email dispatch.

### OpenAPI & Complete Specification
- **Interactive OpenAPI Specification:** Defined in [docs/swagger.js](docs/swagger.js) (compatible with Swagger UI and OpenAPI tooling).
- **Full API Specification & Error Codes:** Detailed parameter documentation, payload contracts, and error code tables are documented in [docs/api.docs.md](docs/api.docs.md).

---

## Real-Time / Socket.IO

The real-time engine handles bidirectional communication over WebSockets with built-in connection authentication and anti-abuse safeguards:

- **Connection Pipeline:** Clients connect via `/socket.io/` supplying a valid JWT access token in the connection handshake (`auth.token`).
- **Session Verification:** Verifies the user's active database session and checks token revocation before granting connection.
- **BOLA Room Authorization:** Restricts room subscription (`room:join`, `join_active_chats`) to verified conversation participants.
- **Key Real-Time Events:**
  - `message:send` / `message:receive`: Instant message transmission and receipt.
  - `typing:start` / `typing:stop`: Real-time typing awareness indicators.
  - `message:seen` / `message:delivered`: Real-time read and delivery receipt updates.
  - `user:online` / `user:offline`: Global presence updates.
  - `chat_error` / `group_error` / `socket:rate_limited`: Structured error events for client alerting.

> For complete event dictionaries, payloads, and architectural flows, see [docs/socket.docs.md](docs/socket.docs.md).

---

## Security Controls

The backend incorporates defense-in-depth security mechanisms:

1. **Authentication & Identity:**
   - Cryptographically signed JWT tokens with device binding.
   - Rotatable refresh tokens with automatic invalidation on password change or remote logout.
   - bcrypt password hashing with salt rounds.

2. **Cross-Site Request Forgery (CSRF):**
   - Double-submit HMAC-signed cookie verification enforcing `x-csrf-token` header validation on mutation routes.

3. **Rate Limiting & Abuse Prevention:**
   - Multi-tiered rate limiting per endpoint category backed by Redis.
   - TCP-level socket connection throttling to prevent connection flooding.

4. **Access Control & BOLA Protection:**
   - Broken Object Level Authorization (BOLA) safeguards verifying user ownership and group membership prior to granting access to messages or room channels.

5. **Transport & Headers:**
   - Helmet security headers applied globally.
   - Strict CORS policy requiring explicit origin whitelisting in production.

---

## Testing

Automated testing is built using **Jest** and **Supertest** with an isolated in-memory MongoDB server:

- **Test Harness:** `tests/setup.js` initializes `mongodb-memory-server` and provides comprehensive mocks for external services (Redis, Cloudinary, SMTP).
- **Coverage Areas:**
  - **Unit Tests:** Utility routines, DTO sanitizers, mappers, and repository queries.
  - **Integration Tests:** End-to-end HTTP route execution, CSRF checks, rate limits, and error responses.
  - **Socket Tests:** Connection authentication, room authorization, event emission, and error handling.

To run the complete test suite:
```bash
npm test
```

---

## Deployment

The application is containerized and production-ready:

- **Docker Baseline:** Multi-stage container using `node:20-alpine` defined in `Dockerfile`.
- **Cloud Orchestration:** Deployment manifests provided for Docker Compose (`docker-compose.yml`) and Render web services (`render.yaml`).
- **Graceful Shutdown:** Handles `SIGINT` and `SIGTERM` signals to cleanly disconnect database pools, close Redis connections, and complete in-flight HTTP requests with a fallback timeout.

> For step-by-step production deployment instructions, see [docs/deployment.md](docs/deployment.md).

---

## Documentation Index

Detailed technical specifications are maintained in the `docs/` directory:

| Document | Description |
| :--- | :--- |
| [docs/architecture.md](docs/architecture.md) | In-depth system design, layer responsibilities, and error management |
| [docs/api.docs.md](docs/api.docs.md) | REST API endpoints, request/response schemas, and error code glossary |
| [docs/socket.docs.md](docs/socket.docs.md) | WebSocket architecture, security lifecycle, and event dictionary |
| [docs/deployment.md](docs/deployment.md) | Production infrastructure requirements and deployment procedures |
| [docs/swagger.js](docs/swagger.js) | Complete OpenAPI 3.0.0 schema specification |

---

## Development Notes

- **Fail-Fast Boot:** Missing mandatory environment variables will immediately halt execution during server startup (`validateEnv()`).
- **Log Management:** Operational and error logs are structured using Winston and written to console and the `logs/` directory (ignored by version control).
- **Graceful Shutdown:** The server listens for termination signals and safely releases database connection pools and Redis resources before process exit.