# SAMVOX API Documentation

> **SAMVOX** (*Samvaad* + *Vox*) — *Where Conversations Connect.*

## Table of Contents
0. [System Health & Security Bootstrap](#0-system-health--security-bootstrap)
1. [Authentication & Account Security Engine](#1-authentication--account-security-engine)
2. [Multi-Device Session Engine](#2-multi-device-session-engine)
3. [Profile System](#3-profile-system)
4. [User Engine](#4-user-engine)
5. [Chat Engine](#5-chat-engine)
6. [Group Engine](#6-group-engine)
7. [Message Engine](#7-message-engine)
8. [Upload Engine](#8-upload-engine)
9. [Settings Engine](#9-settings-engine)
10. [Notification Engine](#10-notification-engine)
11. [Contact Inquiry Engine](#11-contact-inquiry-engine)

---

## Global Response Standards
*Every API request will return one of two exact JSON structures.*

**Success Response (`success: true`)**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Human readable success message",
  "data": { ... } // The requested payload
}
```

**Error Response (`success: false`)**
```json
{
  "success": false,
  "message": "Human readable error message",
  "errorCode": "SYS_005", // Matches frontend error handling dictionary
  "errors": [] // Optional array of detailed validation failures
}
```
---

## Master Error Code Glossary
Frontend applications should use these codes to trigger specific UI states (like full-screen maintenance pages or specific warning toasts) rather than relying solely on HTTP status codes.

| Error Code | HTTP Status | Meaning | Suggested Frontend Action |
| :--- | :--- | :--- | :--- |
| `SYS_000` | 500 | Internal Server Error | Show generic "Something went wrong" toast. |
| `SYS_001` | 503 | Maintenance Mode Active | Block requested route/action, check `Retry-After` header, and show maintenance UI. |
| `SYS_002` | 429 | Rate Limit Exceeded | Show "Too Many Requests" warning toast with cooldown timer. |
| `SYS_003` | 400/404 | Invalid ID / Not Found | Show "Resource Not Found" UI. |
| `SYS_004` | 409 | Duplicate Resource | Show "Already Exists" validation error. |
| `SYS_005` | 400 | Database Validation Error | Highlight invalid form fields. |
| `SYS_006` | 500 | Email Template Not Found | Server failed to render outgoing notification template. |
| `SYS_007` | 503 | Email Delivery Failed | SMTP / NodeMailer failure when dispatching email. |
| `SYS_008` | 400 | Invalid Payload Parameters | Highlight missing or malformed service payload inputs. |
| `SYS_009` | 500 | Template Content Missing | Rendered template generated empty subject or markup. |
| `SYS_010` | 503 | Feature Disabled via Environment Flags | Show "Feature temporarily unavailable" notice. |
| `FILE_002`| 400 | Unsupported File Type | Show "Invalid File" warning. |
| `AUTH_001`| 401 | Token Expired | Trigger silent token refresh via `/api/v1/auth/refresh-token`. |
| `AUTH_002`| 401 | Token Invalid | Clear storage and redirect to `/login`. |
| `AUTH_003`| 403 | Account Suspended / Inactive | Display account suspension modal with support contact. |
| `AUTH_004`| 403 | Account Locked (Brute Force) | Lock login button during temporary lockout and display alert. |
| `AUTH_005`| 400 | Password Required for Deletion | Highlight password field in deletion modal. |
| `AUTH_006`| 401 | Invalid Deletion Password | Show "Incorrect password" error in deletion modal. |
| `AUTH_007`| 401 | Invalid Credentials | Show "Invalid email/username or password". |
| `AUTH_008`| 403 | Email Not Verified | Redirect user to OTP verification screen. |
| `AUTH_009`| 400 | Invalid OTP / CSRF Mismatch | Highlight OTP input as incorrect or refresh CSRF token. |
| `AUTH_010`| 400 | OTP Expired | Prompt user to click "Resend Code". |
| `AUTH_011`| 400 | OTP Max Attempts Exceeded | Invalidate session and require requesting a fresh OTP. |
| `AUTH_012`| 429 | OTP Resend Cooldown Active | Disable resend button and show countdown timer. |
| `AUTH_013`| 401 | Refresh Token Invalid | Force logout and clear all active auth state. |
| `AUTH_014`| 401 | Refresh Token Reused (Theft Detected) | Force logout across all tabs and prompt to re-login immediately. |
| `AUTH_015`| 401 | Unauthorized Access | Protected route hit without valid Bearer token. |
| `AUTH_016`| 403 | Forbidden Action | User does not have sufficient role/permissions. |
| `AUTH_022`| 400 | Invalid Current Password | Highlight current password field during password change. |
| `AUTH_023`| 400 | Same Password Error | Prompt user that new password must differ from current. |
| `AUTH_024`| 403 | Account Disabled | Account is deactivated. |
| `AUTH_025`| 403 | Account Deletion Pending | Display account restoration prompt on login. |
| `SESSION_001`| 404 | Session Not Found | Remove session from local list view. |
| `SESSION_002`| 403 | Unauthorized Session Access | Prevent IDOR attempts to revoke other users' hardware. |
| `SESSION_003`| 400 | Current Session Revoke Error | Prompt user to use standard `/logout` for current device. |
| `SESSION_004`| 403 | Maximum Device Sessions Exceeded | Oldest device evicted via FIFO policy. |
| `SESSION_005`| 403 | Device Not Trusted | Prompt for secondary verification. |
| `SESSION_006`| 403 | Suspicious Login Detected | Flagged for unusual IP or country hop. |
| `NTF_001`| 404 | Notification Not Found | Remove notification from active inbox list view. |
| `NTF_002`| 400 | Notification Already Read | Update UI indicator without repeating network request. |
| `NTF_003`| 403 | Unauthorized Notification Access | IDOR violation: user does not own notification. |
| `NTF_004`| 404/410 | Notification Already Deleted | Inform user that target notification has already been removed. |
| `NTF_005`| 400 | Invalid Notification Type | Payload rejected due to unsupported notification event type. |
| `NTF_006`| 400 | No Notifications Selected | Batch operation rejected because empty ID array was submitted. |
| `NTF_007`| 400/500 | Recipient ID Required | System failed to establish a valid recipient user ID. |

---

## 0. System Health & Security Bootstrap
Base URL: `/health` & `/api/v1`

### Check System Status
**Endpoint:** `GET /health`
**Auth Required:** No
**Rate Limit:** Protected via `rateLimitMiddleware("health")`
**Description:** Polled by load balancers and frontends on startup to verify system availability and check multi-tier maintenance mode state (`globalMaintenance`, `disabledModules`, `disabledEndpoints`).

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "All systems operational",
  "data": {
    "status": "healthy",
    "globalMaintenance": false,
    "disabledModules": [],
    "disabledEndpoints": [],
    "version": "1.0.0",
    "server": "Online",
    "environment": "production",
    "database": "Connected",
    "cache": "Connected",
    "socket": "Connected",
    "cloudinary": "Configured",
    "cpuCount": 4,
    "uptimeSeconds": 120,
    "memory": {
      "rss": "85 MB",
      "heapUsed": "42 MB"
    },
    "timestamp": "2026-09-27T06:30:00.000Z"
  }
}
```
*Note: If `globalMaintenance` is true, the frontend should immediately lock the application UI.*

---

### Get CSRF Bootstrap Token
**Endpoint:** `GET /api/v1/csrf-token`  
**Auth Required:** No (Public)  
**Description:** Fetched by single-page application (SPA) frontends on initial boot before submitting any mutation requests. Sets an unforgeable, context-bound `XSRF-TOKEN` cookie (or `__Host-XSRF-TOKEN` in production) and returns the token for local state binding.

**Security Requirements:**
* Frontend MUST send this token in the `x-csrf-token` (or `x-xsrf-token`) header on all state-changing operations (`POST`, `PUT`, `PATCH`, `DELETE`).
* The token contains a cryptographic HMAC signature, timestamp expiry (2-hour TTL), and is cryptographically bound to the authenticated MongoDB session ID upon login/refresh.

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "csrfToken": ""
  }
}
```

---

### Get Client Application Configuration
**Endpoint:** `GET /api/v1/config/client`  
**Auth Required:** No (Public)  
**Rate Limit:** Protected via `rateLimitMiddleware("health")`  
**Description:** Returns public backend operational constants, pagination defaults, upload size/MIME limits, auth/group/chat validation constraints, supported themes/languages, and the canonical `SOCKET_EVENTS` dictionary so clients can synchronize without duplicating constants.

---

## 1. Authentication & Account Security Engine
Base URL: `/api/v1/auth`

**Important Note for Frontend Developers:** Public onboarding routes (`/register`, `/login`, `/verify-email`, `/forgot-password`, etc.) are protected with specialized Redis-backed rate limiters using the universal dispatcher pattern (`rateLimitMiddleware("auth")`, `rateLimitMiddleware("otp")`, `rateLimitMiddleware("password_reset")`). All state-changing requests require the `x-csrf-token` header. Once authenticated, endpoints require the standard `Authorization: Bearer <accessToken>` header alongside the client device identification header `x-device-id`.

---

### Register User
**Endpoint:** `POST /api/v1/auth/register`  
**Auth Required:** No  
**Description:** Registers a new user account, creates default settings, hashes the password via industry-standard salted hashing, and dispatches a 6-digit email verification OTP to the user's registered email.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `name` | `string` | Optional. Max 50 characters. |
| `username` | `string` | **Required.** Min 3, Max 30 characters. Lowercase alphanumeric and underscores (`_`) only. |
| `email` | `string` | **Required.** Valid email address format. |
| `password` | `string` | **Required.** Min 8, Max 128 characters. |

**Success Response (201 Created):**
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Registration successful. Please verify your email with the OTP sent.",
  "data": {
    "user": {
      "id": "",
      "name": "Jane Doe",
      "username": "janedoe",
      "email": "jane@example.com",
      "role": "user",
      "avatar": null,
      "isEmailVerified": false,
      "createdAt": "2026-08-21T21:00:00.000Z"
    },
    "isEmailVerified": false,
    "requiresVerification": true,
    "message": "Registration successful. Please verify your email with the OTP sent."
  }
}
```

**Error Responses:**
* `400 Bad Request`: Validation failure on input fields (`errorCode: "SYS_005"`).
* `409 Conflict`: Email or Username is already registered (`errorCode: "USER_002"`).
* `429 Too Many Requests`: Registration rate limit exceeded (`errorCode: "SYS_002"`).

---

### Verify Email Address
**Endpoint:** `POST /api/v1/auth/verify-email`  
**Auth Required:** No  
**Description:** Verifies an account using the 6-digit numeric OTP sent during registration.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `email` | `string` | **Required.** Registered email address. |
| `otp` | `string` | **Required.** Exactly 6 numeric digits. |
| `purpose` | `string` | **Required.** Must be `"EMAIL_VERIFICATION"`. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Email address verified successfully.",
  "data": null
}
```

**Error Responses:**
* `400 Bad Request`: Invalid OTP code, expired OTP, or max verification attempts exceeded (`errorCode: "AUTH_009"`, `"AUTH_010"`, `"AUTH_011"`).

---

### Resend Verification / Password OTP
**Endpoint:** `POST /api/v1/auth/resend-otp`  
**Auth Required:** No  
**Description:** Generates and emails a fresh 6-digit OTP. Enforces an automated cooldown period per recipient to prevent spam.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `email` | `string` | **Required.** Registered email address. |
| `purpose` | `string` | **Required.** Must be `"EMAIL_VERIFICATION"` or `"PASSWORD_RESET"`. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Verification code sent to your email.",
  "data": null
}
```

**Error Responses:**
* `404 Not Found`: Account does not exist (`errorCode: "USER_001"`).
* `429 Too Many Requests`: Cooldown active; please wait before resending (`errorCode: "AUTH_012"`).

---

### Login & Device Authentication
**Endpoint:** `POST /api/v1/auth/login`  
**Auth Required:** No  
**Description:** Authenticates credentials, generates JWT access/refresh token pair, registers the device session in MongoDB with geolocation tracking, rotates the CSRF token bound to the new session ID, and handles automatic 30-day deletion cancellation if in grace period.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `identifier` | `string` | **Required.** User email or username. |
| `password` | `string` | **Required.** Plain-text password. |
| `deviceId` | `string` | **Required.** Unique device fingerprint or persistent client UUID. |
| `deviceName` | `string` | Optional. User-friendly hardware/browser label (e.g. "MacBook Pro - Chrome"). Max 100 chars. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Logged in successfully.",
  "data": {
    "user": {
      "id": "",
      "name": "Jane Doe",
      "username": "janedoe",
      "email": "jane@example.com",
      "role": "user",
      "avatar": null,
      "isEmailVerified": true,
      "createdAt": "2026-08-21T21:00:00.000Z"
    },
    "tokens": {
      "accessToken": "",
      "refreshToken": "",
      "tokenType": "Bearer",
      "expiresIn": "15m"
    },
    "csrfToken": "",
    "session": {
      "id": "",
      "deviceId": "",
      "deviceName": "Chrome on macOS",
      "isTrustedDevice": false,
      "lastActiveAt": "2026-08-21T21:05:00.000Z"
    }
  }
}
```

**Security & Edge Cases:**
* **Brute-force protection:** Repeated consecutive failed attempts trigger an automated account security lockout (`AUTH_004`).
* **Session limit enforcement:** When active device count reaches `MAX_ACTIVE_SESSIONS_PER_USER` (10), the least recently used session is evicted automatically via FIFO.
* **Account Restoration:** If an account was scheduled for deletion within the 30-day grace period, logging in automatically restores the account and emits `AUTH.ACCOUNT_RESTORED`.

**Error Responses:**
* `401 Unauthorized`: Invalid identifier or password (`errorCode: "AUTH_007"`).
* `403 Forbidden`: Email not verified (`AUTH_008`), account suspended (`AUTH_003`), or locked (`AUTH_004`).

---

### Refresh Access Token
**Endpoint:** `POST /api/v1/auth/refresh-token`  
**Auth Required:** No (Validated via Refresh Token payload)  
**Description:** Exchanges an active Refresh Token for a fresh short-lived Access Token (15m) and rotated Refresh Token. Validates session context against the incoming `x-csrf-token` header.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `refreshToken` | `string` | **Required.** Signed JWT refresh token. |
| `deviceId` | `string` | **Required.** Client device identifier. |
| `deviceName` | `string` | Optional. Hardware label. Max 100 chars. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Access token refreshed successfully.",
  "data": {
    "accessToken": "",
    "refreshToken": "",
    "tokenType": "Bearer",
    "expiresIn": "15m",
    "csrfToken": ""
  }
}
```

**Security Alerts:**
* **Token Reuse Detection:** If an invalidated/stolen refresh token is submitted, the backend immediately purges the entire token family (`tokenFamily`) and revokes all sessions associated with that lineage (`errorCode: "AUTH_014"`).

---

### Forgot Password
**Endpoint:** `POST /api/v1/auth/forgot-password`  
**Auth Required:** No  
**Description:** Requests a 6-digit password reset OTP. Employs anti-enumeration response masking (always returns success even if email is not found).

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `email` | `string` | **Required.** User's registered email address. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password reset OTP sent to your registered email.",
  "data": null
}
```

---

### Verify Password Reset OTP
**Endpoint:** `POST /api/v1/auth/verify-reset-otp`  
**Auth Required:** No  
**Description:** Pre-validates that the reset OTP is valid before prompting user for a new password.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `email` | `string` | **Required.** Registered email address. |
| `otp` | `string` | **Required.** Exactly 6 numeric digits. |
| `purpose` | `string` | **Required.** Must be `"PASSWORD_RESET"`. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "OTP verified successfully. You may now reset your password.",
  "data": null
}
```

---

### Reset Password
**Endpoint:** `POST /api/v1/auth/reset-password`  
**Auth Required:** No  
**Description:** Verifies and consumes the OTP, updates the user's password with Bcrypt hashing, revokes all active device sessions, severs real-time WebSocket connections, and clears CSRF cookies.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `email` | `string` | **Required.** Registered email address. |
| `otp` | `string` | **Required.** 6-digit numeric OTP code. |
| `newPassword` | `string` | **Required.** Min 8, Max 128 characters. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password reset successfully. Please log in with your new password.",
  "data": null
}
```

---

### Get Current User Profile
**Endpoint:** `GET /api/v1/auth/me`  
**Auth Required:** Yes (Bearer Token)  
**Description:** Returns the authenticated user's private profile and role details.

**Success Response (200 OK):** Returns the private user object wrapped in the standard success payload.

---

### Logout Single Device
**Endpoint:** `POST /api/v1/auth/logout`  
**Auth Required:** Yes (Bearer Token)  
**Description:** Immediately blacklists the active JWT access token in Redis until native expiration, marks the target device session as revoked in MongoDB, clears the client CSRF cookie, and force-disconnects that specific device's socket connection.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `deviceId` | `string` | **Required.** Unique device ID of the session to terminate. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Logged out successfully from this device.",
  "data": null
}
```

---

### Logout All Devices
**Endpoint:** `POST /api/v1/auth/logout-all`  
**Auth Required:** Yes (Bearer Token)  
**Description:** Global Panic Logout. Blacklists the caller's JWT, marks all user sessions as revoked in MongoDB, clears CSRF cookies, and terminates all active WebSocket connections across all devices.

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Logged out from all active devices successfully.",
  "data": null
}
```

---

### Change Password
**Endpoint:** `POST /api/v1/auth/change-password`  
**Auth Required:** Yes (Bearer Token)  
**Description:** Authenticated password change. Validates old password, ensures new password differs, updates hash, terminates all other active device sessions, blacklists the old JWT, and dispatches a security alert email.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `currentPassword` | `string` | **Required.** Current plain-text password. |
| `newPassword` | `string` | **Required.** Min 8, Max 128 characters. Must differ from current password. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password changed successfully.",
  "data": null
}
```

**Error Responses:**
* `400 Bad Request`: Incorrect current password (`AUTH_022`) or new password equals old password (`AUTH_023`).

---

### Schedule Account Deletion
**Endpoint:** `DELETE /api/v1/auth/account`  
**Auth Required:** Yes (Bearer Token)  
**Description:** Requires password confirmation. Flags account as `isDeleted: true`, sets a 30-day grace period timestamp (`deletionScheduledAt`), revokes all active sessions, and queues a scheduled deletion alert email. User media is preserved until the 30-day cron job permanently wipes records and Cloudinary assets.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `password` | `string` | **Required.** Password for confirmation. |
| `reason` | `string` | Optional. Max 500 characters. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Account scheduled for deletion. You can log back in within 30 days to cancel.",
  "data": {
    "gracePeriodEndsAt": "2026-09-20T21:00:00.000Z"
  }
}
```

---

### Step-Up Identity Verification & Feature-Flagged Auth Endpoints

#### Step-Up Identity Verification (For Sensitive Actions / GDPR Data Export)
* **Send Step-Up OTP:** `POST /api/v1/auth/send-stepup-otp` — Auth required, `rateLimitMiddleware("otp")`. Sends a verification OTP to the authenticated user's email.
* **Verify Identity:** `POST /api/v1/auth/verify-identity` — Auth required, `rateLimitMiddleware("auth")`. Validates `{ method, password?, otp? }` and returns a short-lived `verificationToken`.

#### OAuth & Two-Factor Authentication (Feature Flag Protected)
The following endpoints are guarded by `maintenanceMiddleware.js` and return `503 Service Unavailable` (`errorCode: "SYS_010"`, `Retry-After: 300`) when their respective environment flags (`ENABLE_OAUTH` / `ENABLE_2FA`) are `false`:

* **Google OAuth Redirect Flow:** `GET /api/v1/auth/google/start` and `GET /api/v1/auth/google/callback` (Enabled when `ENABLE_OAUTH=true`)
* **GitHub OAuth Redirect Flow:** `GET /api/v1/auth/github/start` and `GET /api/v1/auth/github/callback` (Enabled when `ENABLE_OAUTH=true`)
* **Google OAuth Token/Code Exchange:** `POST /api/v1/auth/google` (Enabled when `ENABLE_OAUTH=true`)
* **GitHub OAuth Code Exchange:** `POST /api/v1/auth/github` (Enabled when `ENABLE_OAUTH=true`)
* **Initiate 2FA Setup:** `POST /api/v1/auth/2fa/enable` (Auth required, enabled when `ENABLE_2FA=true`)
* **Confirm 2FA Setup:** `POST /api/v1/auth/2fa/confirm-enable` (Auth required, enabled when `ENABLE_2FA=true`)
* **Verify 2FA Login Challenge:** `POST /api/v1/auth/2fa/verify` (Public with `mfaToken` + `otp`, enabled when `ENABLE_2FA=true`)
* **Disable 2FA:** `POST /api/v1/auth/2fa/disable` (Auth required, enabled when `ENABLE_2FA=true`)

---

## 2. Multi-Device Session Engine
Base URL: `/api/v1/sessions`

**Important Note for Frontend Developers:** All session routes require a valid Bearer Token and are rate-limited to 60 requests per 15 minutes (`rateLimitMiddleware("session")`). These endpoints power multi-device hardware management, device revocation, trusted hardware tagging, and session audit history.

---

### Get All Active Sessions
**Endpoint:** `GET /api/v1/sessions`  
**Auth Required:** Yes  
**Description:** Retrieves a list of all currently active hardware and browser sessions for the logged-in user, flagging `isCurrent: true` on the requesting device.

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Active sessions retrieved successfully.",
  "data": {
    "totalActiveSessions": 2,
    "sessions": [
      {
        "id": "",
        "deviceId": "",
        "deviceName": "Chrome on macOS",
        "browser": "Chrome 125.0",
        "os": "macOS 14.5",
        "location": "Bhubaneswar, India",
        "isCurrent": true,
        "lastActiveAt": "2026-08-21T21:10:00.000Z"
      },
      {
        "id": "",
        "deviceId": "",
        "deviceName": "Safari on iPhone",
        "browser": "Mobile Safari",
        "os": "iOS 17.5",
        "location": "Mumbai, India",
        "isCurrent": false,
        "lastActiveAt": "2026-08-21T20:45:00.000Z"
      }
    ]
  }
}
```

---

### Get Current Device Session
**Endpoint:** `GET /api/v1/sessions/current`  
**Auth Required:** Yes  
**Description:** Returns detailed device and network metadata for the calling client session.

**Success Response (200 OK):** Returns single session details object.

---

### Get Session Details by ID
**Endpoint:** `GET /api/v1/sessions/:sessionId`  
**Auth Required:** Yes  
**Description:** Retrieves deep security metadata for a specific session ID (includes creation timestamp, expiry, and trusted device state). Protected against IDOR (users can only query their own sessions).

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Session details retrieved successfully.",
  "data": {
    "session": {
      "id": "",
      "userId": "",
      "deviceId": "",
      "deviceName": "Chrome on macOS",
      "browser": "Chrome 125.0",
      "os": "macOS 14.5",
      "location": "Bhubaneswar, India",
      "isTrustedDevice": false,
      "isCurrent": true,
      "isRevoked": false,
      "lastActiveAt": "2026-08-21T21:10:00.000Z",
      "createdAt": "2026-08-21T18:00:00.000Z",
      "expiresAt": "2026-08-28T18:00:00.000Z"
    }
  }
}
```

---

### Get Session History & Audit Trail
**Endpoint:** `GET /api/v1/sessions/history`  
**Auth Required:** Yes  
**Description:** Returns a paginated list of all past, active, expired, and revoked device sessions.

**Query Parameters:**
| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | `integer` | `1` | Page number. |
| `limit` | `integer` | `10` | Number of records per page (Max 10). |

**Success Response (200 OK):** Returns paginated session list with `total`, `page`, `limit`, and `totalPages`.

---

### Get Session Statistics
**Endpoint:** `GET /api/v1/sessions/statistics`  
**Auth Required:** Yes  
**Description:** Returns an aggregated breakdown of active hardware, trusted devices, and client platform types (Web, Mobile, Desktop).

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Session activity statistics retrieved successfully.",
  "data": {
    "statistics": {
      "totalSessions": 5,
      "activeDevices": 2,
      "trustedDevices": 1,
      "deviceBreakdown": {
        "web": 1,
        "mobile": 1,
        "desktop": 0,
        "other": 0
      }
    }
  }
}
```

---

### Revoke Specific Session (Remote Logout)
**Endpoint:** `DELETE /api/v1/sessions/:sessionId`  
**Auth Required:** Yes  
**Description:** Remotely signs out a specific device. Marks session as revoked and pushes a real-time `session:revoked` event to disconnect that socket immediately.

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Device session terminated successfully.",
  "data": null
}
```

**Error Responses:**
* `403 Forbidden`: Attempting to revoke a session belonging to another user (`SESSION_002`).
* `404 Not Found`: Session does not exist (`SESSION_001`).

---

### Revoke All Other Sessions
**Endpoint:** `DELETE /api/v1/sessions/others`  
**Auth Required:** Yes  
**Description:** Terminates all active device sessions EXCEPT the calling client device. Disconnects all other active WebSockets.

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "All other active device sessions terminated successfully.",
  "data": null
}
```

---

### Revoke All Sessions (Panic Button)
**Endpoint:** `DELETE /api/v1/sessions`  
**Auth Required:** Yes  
**Description:** Terminates every active session across all devices.

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "All active device sessions terminated successfully.",
  "data": null
}
```

---

### Rename Device Session
**Endpoint:** `PATCH /api/v1/sessions/:sessionId/name`  
**Auth Required:** Yes  
**Description:** Assigns a custom friendly label to a device (e.g. "Work Laptop").

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `deviceName` | `string` | **Required.** Max 100 characters. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Device session renamed successfully.",
  "data": {
    "session": { ... }
  }
}
```

---

### Mark Device as Trusted
**Endpoint:** `POST /api/v1/sessions/:sessionId/trust`  
**Auth Required:** Yes  
**Description:** Flags a device as trusted and registers its `deviceId` to the user's hardware trust list (used for 2FA bypass).

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Device marked as trusted.",
  "data": null
}
```

---

### Remove Device from Trusted List
**Endpoint:** `DELETE /api/v1/sessions/:sessionId/trust`  
**Auth Required:** Yes  
**Description:** Removes trusted status from a device.

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Device removed from trusted list.",
  "data": null
}
```

---

## 3. Profile System
Base URL: `/api/v1/profile` 

### Get My Profile
**Endpoint:** `GET /api/v1/profile/me`
**Auth Required:** Yes (Bearer Token)
**Description:** Retrieves the logged-in user's complete profile.

**Success Response (200 OK):** Returns the private user object wrapped in the standard success payload.

**Error Responses:**
* `401 Unauthorized`: Invalid or missing token.
* `503 Service Unavailable`: Profile module is under maintenance (`errorCode: "SYS_001"`).

---

### Update Profile
**Endpoint:** `PATCH /api/v1/profile/update`
**Auth Required:** Yes (Bearer Token)
**Description:** Updates the logged-in user's public and private profile details.

**Request Body (JSON):**
*Note: All fields are optional, but at least one field must be provided.*

| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `name` | `string` | Min: 2, Max: 50 characters. Allows letters, spaces, hyphens (`-`), and apostrophes (`'`). |
| `username` | `string` | Min: 3, Max: 30 characters. Alphanumeric and underscores (`_`) only. Must be unique. |
| `bio` | `string` | Max: 150 characters. Can be an empty string to clear the bio. |
| `avatar` | `string` | Must be a valid HTTP/HTTPS URL. Max length: 500 characters. |
| `coverImage` | `string` | Must be a valid HTTP/HTTPS URL. Max length: 500 characters. |

**Success Response (200 OK):**
Returns the newly updated private profile object wrapped in the standard success payload.

**Error Responses:**
* `400 Bad Request`: Validation failed (e.g., URL exceeds 500 characters, invalid name format). Will include `errors` array.
* `409 Conflict`: Username already taken by another user (`errorCode: "SYS_004"`).
* `503 Service Unavailable`: Profile module is under maintenance (`errorCode: "SYS_001"`).

---

### Delete Avatar
**Endpoint:** `DELETE /api/v1/profile/avatar`
**Auth Required:** Yes (Bearer Token)
**Description:** Removes the user's avatar from Cloudinary and clears the URL from their profile.

**Success Response (200 OK):** 

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Avatar deleted successfully",
  "data": null
}
```

**Error Responses:**
* `401 Unauthorized`: Invalid or missing token.
* `503 Service Unavailable`: Profile module is under maintenance (`errorCode: "SYS_001"`).

---

### Get User Profile (Public)
**Endpoint:** `GET /api/v1/profile/:username`
**Auth Required:** Yes (Bearer Token)
**Description:** Retrieves the public-facing profile of any user by their unique username.

**Success Response (200 OK):** Returns the public user object (excludes private data like email) wrapped in the standard success payload.

**Error Responses:**
* `401 Unauthorized`: Invalid or missing token.
* `404 Not Found`: User does not exist (`errorCode: "SYS_003"`).
* `503 Service Unavailable`: Profile module is under maintenance (`errorCode: "SYS_001"`).

---

## 4. User Engine
Base URL: `/api/v1/users`

**Important Note for Frontend Developers:** All user routes require a valid Bearer Token. These endpoints handle user discovery, real-time presence tracking, and relationship safety tools (blocking, muting, and reporting). The endpoints utilize rate limiters to prevent abuse.

---

### Search Users
**Endpoint:** `GET /api/v1/users/search`
**Auth Required:** Yes
**Description:** Performs a full-text search across user names and usernames for discovery. Automatically excludes the logged-in user from the results.

**Query Parameters:**
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `query` | `string` | **Yes** | The search string (Minimum 2 characters). |
| `page` | `integer` | No | Default `1`. |
| `limit` | `integer` | No | Default `20`, Max `50`. |

**Success Response (200 OK):** Returns a paginated list of minimal user objects wrapped in the standard success payload.

---

### Get Recent Contacts
**Endpoint:** `GET /api/v1/users/recent-contacts`
**Auth Required:** Yes
**Description:** Fetches a paginated list of users the logged-in user has recently interacted with, sorted by the most recent interaction time.

**Query Parameters:**
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `page` | `integer` | No | Default `1`. |
| `limit` | `integer` | No | Default `20`. |

**Success Response (200 OK):** Returns an array of recent contact user objects.

---

### Get Suggested Users
**Endpoint:** `GET /api/v1/users/suggestions`
**Auth Required:** Yes
**Description:** Fetches a paginated list of suggested users to chat with. Automatically filters out the current user and any users they have blocked.

**Query Parameters:**
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `page` | `integer` | No | Default `1`. |
| `limit` | `integer` | No | Default `20`. |

**Success Response (200 OK):** Returns an array of suggested user objects.

---

### Update Presence & Status Message
**Endpoint:** `PATCH /api/v1/users/presence`
**Auth Required:** Yes
**Description:** Updates the logged-in user's custom status message and presence state. Emits real-time socket events to active contacts.

**Request Body (JSON):**
*Note: All fields are optional, but at least one field (`presenceStatus` or `statusMessage`) must be provided.*

| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `presenceStatus` | `string` | Optional. Must be exactly one of: `"online"`, `"offline"`, `"away"`, or `"busy"`. |
| `statusMessage` | `string` | Optional. Max: 100 characters. Can be an empty string to clear it. |

**Success Response (200 OK):** Returns the updated presence object.

---

### Get User Public Profile
**Endpoint:** `GET /api/v1/users/:id`
**Auth Required:** Yes
**Description:** Retrieves another user's sanitized public profile by their unique user ID. Includes dynamically calculated mutual group statistics.

**Success Response (200 OK):** Returns the public user profile.
**Error Responses:**
* `404 Not Found`: User does not exist or is deleted (`errorCode: "USER_001"`).

---

### Check User Presence
**Endpoint:** `GET /api/v1/users/:id/presence`
**Auth Required:** Yes
**Description:** Fetches the real-time presence data (`isOnline`, `presenceStatus`, `lastSeen`, `statusMessage`) for a specific user.

**Success Response (200 OK):** Returns the focused presence payload.
**Error Responses:**
* `404 Not Found`: User does not exist (`errorCode: "USER_001"`).

---

### Get Mutual Groups
**Endpoint:** `GET /api/v1/users/:id/mutual-groups`
**Auth Required:** Yes
**Description:** Fetches a list of public and private groups that both the logged-in user and the target user are members of.

**URL Parameters:**
| Parameter | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `id` | `string` | Required. Valid MongoDB ObjectId of the target user. |

**Query Parameters:**
| Parameter | Type | Validation Rules & Defaults |
| :--- | :--- | :--- |
| `page` | `integer` | Optional. Page number. Default: `1`, Min: `1`. |
| `limit` | `integer` | Optional. Results per page. Default: `10`, Min: `1`, Max: `50`. |

**Success Response (200 OK):** Returns an array of basic group objects.

---

### Block User
**Endpoint:** `POST /api/v1/users/:id/block`
**Auth Required:** Yes
**Description:** Blocks a target user, preventing them from interacting with the current user.

**Success Response (200 OK):** Returns success confirmation.
**Error Responses:**
* `400 Bad Request`: Cannot block yourself (`errorCode: "USER_003"`).
* `409 Conflict`: User is already blocked (`errorCode: "USER_005"`).

---

### Unblock User
**Endpoint:** `DELETE /api/v1/users/:id/block`
**Auth Required:** Yes
**Description:** Unblocks a previously blocked user.

**Success Response (200 OK):** Returns success confirmation.
**Error Responses:**
* `400 Bad Request`: User is not currently blocked (`errorCode: "USER_006"`).

---

### Mute User
**Endpoint:** `POST /api/v1/users/:id/mute`
**Auth Required:** Yes
**Description:** Mutes push notifications and alerts from a specific user.

**Success Response (200 OK):** Returns success confirmation.
**Error Responses:**
* `400 Bad Request`: Cannot mute yourself (`errorCode: "USER_004"`).

---

### Unmute User
**Endpoint:** `DELETE /api/v1/users/:id/mute`
**Auth Required:** Yes
**Description:** Unmutes a previously muted user, restoring notifications.

**Success Response (200 OK):** Returns success confirmation.

---

### Report User
**Endpoint:** `POST /api/v1/users/:id/report`
**Auth Required:** Yes
**Description:** Reports a user to the system administrators for moderation. Queues an alert for the trust & safety team.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `reason` | `string` | **Required.** The primary reason for the report (e.g., "Spam", "Harassment"). |
| `details` | `string` | Optional. Further explanation or context. |

**Success Response (200 OK):** Returns success confirmation.
**Error Responses:**
* `400 Bad Request`: Cannot report yourself (`errorCode: "USER_003"`).
* `404 Not Found`: Target user does not exist (`errorCode: "USER_001"`).

---

## 5. Chat Engine
Base URL: `/api/v1/chats`

**Important Note for Frontend Developers:** All chat routes require a valid Bearer Token. These endpoints manage the unified inbox and individual chat container settings (pinning, muting, archiving).

---

### Search Chats
**Endpoint:** `GET /api/v1/chats/search`  
**Auth Required:** Yes  
**Description:** Search through the user's active chats. (Placed above dynamic ID routes to prevent routing conflicts).

**Query Parameters:**
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `query` | `string` | No | The search string. |

**Success Response (200 OK):** Returns the search results wrapped in the standard success payload.

---

### Get User's Chats (Inbox)
**Endpoint:** `GET /api/v1/chats`  
**Auth Required:** Yes  
**Description:** Fetches the list of all active chats (inbox) for the logged-in user.

**Success Response (200 OK):** Returns an array of chat objects.

---

### Create or Access a Direct Chat
**Endpoint:** `POST /api/v1/chats/direct`  
**Auth Required:** Yes  
**Description:** Creates a new 1-on-1 chat or fetches the existing one with a specific user.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `participantId` | `string` | **Required.** The unique ID of the user you want to chat with. |

**Success Response (201 Created):** Returns the chat container object.

---

### Get Chat Details
**Endpoint:** `GET /api/v1/chats/:chatId`  
**Auth Required:** Yes  
**Description:** Fetches detailed metadata for a specific chat container.

**Success Response (200 OK):** Returns the chat object.

---

### Delete a Chat
**Endpoint:** `DELETE /api/v1/chats/:chatId`  
**Auth Required:** Yes  
**Description:** Soft-deletes the chat container for the requesting user.

**Success Response (200 OK):** Returns success confirmation.

---

### Pin a Chat
**Endpoint:** `PATCH /api/v1/chats/:chatId/pin`  
**Auth Required:** Yes  
**Description:** Pins a chat to the top of the user's inbox.

**Success Response (200 OK):** Returns the updated chat object.

---

### Unpin a Chat
**Endpoint:** `PATCH /api/v1/chats/:chatId/unpin`  
**Auth Required:** Yes  
**Description:** Unpins a chat from the user's inbox.

**Success Response (200 OK):** Returns the updated chat object.

---

### Mute a Chat
**Endpoint:** `PATCH /api/v1/chats/:chatId/mute`  
**Auth Required:** Yes  
**Description:** Mutes push notifications for a specific chat.

**Success Response (200 OK):** Returns the updated chat object.

---

### Unmute a Chat
**Endpoint:** `PATCH /api/v1/chats/:chatId/unmute`  
**Auth Required:** Yes  
**Description:** Unmutes push notifications for a specific chat.

**Success Response (200 OK):** Returns the updated chat object.

---

### Archive a Chat
**Endpoint:** `PATCH /api/v1/chats/:chatId/archive`  
**Auth Required:** Yes  
**Description:** Moves a chat to the archived folder.

**Success Response (200 OK):** Returns the updated chat object.

---

### Unarchive a Chat
**Endpoint:** `PATCH /api/v1/chats/:chatId/unarchive`  
**Auth Required:** Yes  
**Description:** Removes a chat from the archived folder.

**Success Response (200 OK):** Returns the updated chat object.

---

### Restore a Deleted Chat
**Endpoint:** `PATCH /api/v1/chats/:chatId/restore`  
**Auth Required:** Yes  
**Description:** Restores a previously soft-deleted chat for the requesting user.

**Success Response (200 OK):** Returns the updated chat object.

---

## 6. Group Engine
Base URL: `/api/v1/groups`

**Important Note for Frontend Developers:** All group routes require a valid Bearer Token. Role-based access control (RBAC) is enforced at the database level. Creators and Admins have elevated privileges compared to standard Members. 

---

### Get User Groups
**Endpoint:** `GET /api/v1/groups`
**Auth Required:** Yes
**Description:** Fetches all groups the logged-in user is currently a member of.
**Success Response (200 OK):** Returns an array of group objects.

---

### Create a New Group
**Endpoint:** `POST /api/v1/groups`
**Auth Required:** Yes
**Description:** Creates a new group chat and automatically sets the creator as the Owner.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `name` | `string` | **Required.** The group name. |
| `description` | `string` | Optional. Group description. |
| `members` | `array` | **Required.** Array of user object IDs to add. Minimum 1. |
| `isPublic` | `boolean` | Optional. Default `false`. |
| `allowMemberAdd` | `boolean` | Optional. Permissions flag. |
| `allowMemberInvite` | `boolean` | Optional. Permissions flag. |
| `allowMemberEditInfo` | `boolean` | Optional. Permissions flag. |
| `allowMemberSendMessages` | `boolean` | Optional. Permissions flag. |

**Success Response (201 Created):** Returns the newly created group object.

---

### Get Group Details
**Endpoint:** `GET /api/v1/groups/:groupId`
**Auth Required:** Yes
**Description:** Fetches detailed metadata for a specific group.
**Success Response (200 OK):** Returns the group object.
**Error Responses:** `404 Not Found` or `403 Forbidden` if not a member (and group is not public).

---

### Update Group Info
**Endpoint:** `PUT /api/v1/groups/:groupId`
**Auth Required:** Yes
**Description:** Updates core group metadata. Requires `EDIT_GROUP_INFO` permission.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `name` | `string` | Optional. The new group name. |
| `description` | `string` | Optional. The new description. |
| `isPublic` | `boolean` | Optional. Toggle public visibility. |

**Success Response (200 OK):** Returns the updated group object.

---

### Update Group Settings
**Endpoint:** `PATCH /api/v1/groups/:groupId/settings`
**Auth Required:** Yes
**Description:** Updates specific group permissions. **Only Creators and Admins can perform this action.**

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `allowMemberAdd` | `boolean` | Optional. |
| `allowMemberInvite` | `boolean` | Optional. |
| `allowMemberEditInfo` | `boolean` | Optional. |
| `allowMemberSendMessages` | `boolean` | Optional. |

**Success Response (200 OK):** Returns the updated group object.

---

### Delete a Group
**Endpoint:** `DELETE /api/v1/groups/:groupId`
**Auth Required:** Yes
**Description:** Permanently deletes a group. **Only the Group Creator can perform this action.**
**Success Response (200 OK):** Returns confirmation of deletion.

---

### Get Group Statistics
**Endpoint:** `GET /api/v1/groups/:groupId/stats`
**Auth Required:** Yes
**Description:** Fetches basic metadata stats for the group (member counts, etc).
**Success Response (200 OK):** Returns the stats payload.

---

### Search Group Members
**Endpoint:** `GET /api/v1/groups/:groupId/members/search`
**Auth Required:** Yes
**Description:** Performs a paginated search for users within a specific group.

**Query Parameters:**
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `q` | `string` | No | The search string. |
| `page` | `integer` | No | Default `1`. |
| `limit` | `integer` | No | Default `20`. |

**Success Response (200 OK):** Returns paginated member results.

---

### Search Messages in a Group
**Endpoint:** `GET /api/v1/groups/:groupId/messages/search`
**Auth Required:** Yes
**Description:** Searches chat history exclusively within this group.
**Query Parameters:** Standard search query, page, and limit.
**Success Response (200 OK):** Returns paginated message objects.

---

### Add Members to Group
**Endpoint:** `POST /api/v1/groups/:groupId/members`
**Auth Required:** Yes
**Description:** Adds an array of new users to the group.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `userIds` | `array` | **Required.** Array of user IDs. |

**Success Response (200 OK):** Returns the updated group member list.

---

### Remove Member from Group
**Endpoint:** `DELETE /api/v1/groups/:groupId/members/:userId`
**Auth Required:** Yes
**Description:** Removes a user from the group. Admins can kick standard members. Creators can kick Admins.
**Success Response (200 OK):** Returns the updated group.

---

### Leave a Group
**Endpoint:** `POST /api/v1/groups/:groupId/leave`
**Auth Required:** Yes
**Description:** Current logged-in user leaves the group. (Creators must transfer ownership before leaving).
**Success Response (200 OK):** Returns success confirmation.

---

### Promote a Member to Admin
**Endpoint:** `PUT /api/v1/groups/:groupId/admins/:userId/promote`
**Auth Required:** Yes
**Description:** Elevates a standard member to Admin status.
**Success Response (200 OK):** Returns the updated group.

---

### Demote an Admin to Member
**Endpoint:** `PUT /api/v1/groups/:groupId/admins/:userId/demote`
**Auth Required:** Yes
**Description:** Downgrades an Admin back to standard Member status.
**Success Response (200 OK):** Returns the updated group.

---

### Transfer Group Ownership
**Endpoint:** `PUT /api/v1/groups/:groupId/transfer-ownership`
**Auth Required:** Yes
**Description:** The current Creator transfers full ownership to another member.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `newOwnerId` | `string` | **Required.** The unique ID of the new owner. |

**Success Response (200 OK):** Returns the updated group.

---

### Generate Group Invite Link
**Endpoint:** `POST /api/v1/groups/:groupId/invite`
**Auth Required:** Yes
**Description:** Generates a unique join link/code for the group.
**Success Response (200 OK):** Returns the invite link and code.

---

### Revoke Group Invite Link
**Endpoint:** `DELETE /api/v1/groups/:groupId/invite`
**Auth Required:** Yes
**Description:** Invalidates the current invite link.
**Success Response (200 OK):** Returns success confirmation.

---

### Join Group via Invite Link
**Endpoint:** `POST /api/v1/groups/invite/:inviteCode`
**Auth Required:** Yes
**Description:** User joins a group using a valid invite code.
**Success Response (200 OK):** Returns the group object.

---

### Request to Join Private Group
**Endpoint:** `POST /api/v1/groups/:groupId/request`
**Auth Required:** Yes
**Description:** Submits a join request to an Admin for a private group.
**Success Response (200 OK):** Returns success confirmation.

---

### Approve a Join Request
**Endpoint:** `PUT /api/v1/groups/:groupId/requests/:userId/approve`
**Auth Required:** Yes
**Description:** Admin approves a pending join request.
**Success Response (200 OK):** Returns the updated group.

---

### Reject a Join Request
**Endpoint:** `PUT /api/v1/groups/:groupId/requests/:userId/reject`
**Auth Required:** Yes
**Description:** Admin rejects a pending join request.
**Success Response (200 OK):** Returns success confirmation.

---

## 7. Message Engine
Base URL: `/api/v1/messages`

**Important Note for Frontend Developers:** All message routes require a valid Bearer Token. IDOR (Insecure Direct Object Reference) protection is strictly enforced—users can only fetch, edit, or interact with messages in chats/groups they are active participants in.

---

### Send a New Message
**Endpoint:** `POST /api/v1/messages`
**Auth Required:** Yes
**Description:** Sends a new message to a 1-on-1 chat or a group. Automatically creates a 1-on-1 chat if one does not exist.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `targetId` | `string` | **Required.** The unique ID of the receiving User (for "Chat") or the Group (for "Group"). |
| `targetModel` | `string` | **Required.** Must be exactly `"Chat"` or `"Group"`. |
| `content` | `string` | **Required.** The text content of the message. |

**Success Response (201 Created):**
Returns the newly created message object wrapped in the standard success payload.

**Error Responses:**
* `400 Bad Request`: Validation failed.
* `403 Forbidden`: User is not a participant of the target chat/group.
* `404 Not Found`: Target group or user does not exist.

---

### Get Paginated Messages
**Endpoint:** `GET /api/v1/messages/target/:targetId`
**Auth Required:** Yes
**Description:** Fetches a paginated list of messages for a specific chat room or group. Uses O(1) Redis caching for high performance.

**Query Parameters:**
| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | `integer` | `1` | The page number to retrieve. |
| `limit` | `integer` | `50` | Number of messages per page. |

**Success Response (200 OK):**
Returns an array of message objects.

**Error Responses:**
* `403 Forbidden`: User does not belong to the requested chat/group.

---

### Get Single Message
**Endpoint:** `GET /api/v1/messages/:messageId`
**Auth Required:** Yes
**Description:** Retrieves a specific message by its ID. Protected by membership validation.

**Success Response (200 OK):** Returns the specific message object.

**Error Responses:**
* `404 Not Found`: Message does not exist.
* `403 Forbidden`: User does not have access to the chat containing this message.

---

### Edit Message
**Endpoint:** `PATCH /api/v1/messages/:messageId/edit`
**Auth Required:** Yes
**Description:** Modifies the content of an existing message. Only the original sender can edit it.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `content` | `string` | **Required.** The updated text content. |

**Success Response (200 OK):** Returns the updated message.

**Error Responses:**
* `403 Forbidden`: User is not the sender of the message.
* `404 Not Found`: Message does not exist.
* `409 Conflict`: Cannot edit a message that has already been deleted.

---

### Delete Message (Soft Delete)
**Endpoint:** `DELETE /api/v1/messages/:messageId`
**Auth Required:** Yes
**Description:** Soft-deletes a message. It can be deleted just for the current user or globally for everyone (if the user is the original sender).

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `deletedForEveryone` | `boolean` | Optional (default: `false`). If `true`, hides the message for all participants. |

**Success Response (200 OK):** Returns the updated message state.

**Error Responses:**
* `403 Forbidden`: User attempted to delete for everyone but is not the original sender.
* `404 Not Found`: Message does not exist.

---

### Mark Message as Seen
**Endpoint:** `PATCH /api/v1/messages/:messageId/seen`
**Auth Required:** Yes
**Description:** Acknowledges a single message as read by the current user. Triggers a real-time blue-tick broadcast.

**Success Response (200 OK):** Returns the updated message.

---

### Add Reaction
**Endpoint:** `POST /api/v1/messages/:messageId/react`
**Auth Required:** Yes
**Description:** Attaches an emoji reaction to a message.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `emoji` | `string` | **Required.** The emoji character (e.g., "👍", "❤️"). |

**Success Response (200 OK):** Returns the updated message with the new reaction block.

**Error Responses:**
* `404 Not Found`: Message does not exist.
* `409 Conflict`: Cannot react to a deleted message.

---

### Remove Reaction
**Endpoint:** `DELETE /api/v1/messages/:messageId/react`
**Auth Required:** Yes
**Description:** Removes the current user's specified emoji reaction from a message.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `emoji` | `string` | **Required.** The emoji character to remove. |

**Success Response (200 OK):** Returns the updated message.

---

### Pin / Unpin Message
**Endpoint:** `PATCH /api/v1/messages/:messageId/pin`
**Auth Required:** Yes
**Description:** Toggles the pinned status of a message within a chat or group.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `pinned` | `boolean` | **Required.** `true` to pin, `false` to unpin. |

**Success Response (200 OK):** Returns the updated message.

---

### Star / Unstar Message (Favorites)
**Endpoint:** `PATCH /api/v1/messages/:messageId/star`
**Auth Required:** Yes
**Description:** Adds or removes a message from the current user's personal starred/favorites list.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `starred` | `boolean` | **Required.** `true` to star, `false` to unstar. |

**Success Response (200 OK):** Returns the updated message.

---

### Search Messages
**Endpoint:** `GET /api/v1/messages/search`
**Auth Required:** Yes
**Description:** Performs an advanced text search within a specific chat or group.

**Query Parameters:**
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `query` | `string` | **Yes** | The search keyword or phrase. |
| `targetId` | `string` | **Yes** | The ID of the Chat or Group to search inside. |
| `targetModel`| `string` | **Yes** | `"Chat"` or `"Group"`. |
| `page` | `integer` | No | Default `1`. |
| `limit` | `integer` | No | Default `20`. |

**Success Response (200 OK):**
Returns an array of message objects matching the search query.

**Error Responses:**
* `400 Bad Request`: Missing required query parameters.
* `403 Forbidden`: User is not a member of the requested target chat/group.

---

## 8. Upload Engine
Base URL: `/api/v1/uploads`

**Important Note for Frontend Developers:** All upload routes require the `Content-Type` header to be set to `multipart/form-data`. The standard successful response for a single file upload will contain the newly expanded media object wrapped in the global success payload:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Media uploaded successfully",
  "data": {
    "url": "",
    "publicId": "",
    "fileName": "document.pdf",
    "mimeType": "application/pdf",
    "size": 1048576,
    "duration": 45 
  }
}
```

**Global Upload Error Responses:**
*Because all upload routes share the same security middleware, any endpoint below can potentially return these standard errors:*
* `400 Bad Request`: Invalid file type, missing file, or file too large (e.g., `errorCode: "FILE_002"`).
* `401 Unauthorized`: Invalid or missing authentication token.
* `429 Too Many Requests`: Upload rate limit exceeded (Max 50 uploads per hour) (`errorCode: "SYS_002"`).
* `503 Service Unavailable`: Media uploads are currently disabled or Cloudinary is unconfigured (`errorCode: "SYS_001"`).

---

### Upload User Avatar
**Endpoint:** `POST /api/v1/uploads/avatar`
**Auth Required:** Yes
**Form Data Key:** `avatar` (File - JPG, PNG, WEBP)
**Description:** Uploads a profile picture, compresses it to 500x500, and returns the URL.

### Upload Cover Image
**Endpoint:** `POST /api/v1/uploads/cover`
**Auth Required:** Yes
**Form Data Key:** `coverImage` (File - JPG, PNG, WEBP)
**Description:** Uploads a profile banner image (Up to 8MB).

### Upload Single Chat Media
**Endpoint:** `POST /api/v1/uploads/chat-media`
**Auth Required:** Yes
**Form Data Key:** `media` (File - Image or Video)
**Description:** Uploads a single media file for a direct message or group chat.

### Upload Voice Note
**Endpoint:** `POST /api/v1/uploads/voice`
**Auth Required:** Yes
**Form Data Key:** `voiceNote` (File - MP3, WAV, OGG, M4A)
**Description:** Uploads an audio message. Cloudinary categorizes this under the 'video' resource type internally.

### Upload Group Icon
**Endpoint:** `POST /api/v1/uploads/group-avatar` & `POST /api/v1/uploads/group-avatar/:groupId`
**Auth Required:** Yes
**Description:** Uploads an avatar for a specific group chat. Caller must be an admin of the group. Supports both body-specified `groupId` and path-parameter `:groupId` aliases.
**Form Data Keys:**
* `groupIcon` (File - JPG, PNG, WEBP) *[Required]*
* `groupId` (Text - String) *[Required for `/group-avatar` if not supplied in path]*

### Upload Document Attachment
**Endpoint:** `POST /api/v1/uploads/attachment`
**Auth Required:** Yes
**Form Data Key:** `document` (File - PDF, DOCX, ZIP, etc.)
**Description:** Uploads a raw document file.

### Bulk Upload Chat Media
**Endpoint:** `POST /api/v1/uploads/multiple`
**Auth Required:** Yes
**Form Data Key:** `mediaFiles` (Array of Files)
**Description:** Uploads multiple media files simultaneously (up to the server-defined limit, usually 10).
**Success Response:** Returns an array of the standard media response objects.

---

## 9. Settings Engine
Base URL: `/api/v1/settings`

**Important Note for Frontend Developers:** All settings routes require a valid Bearer Token. The backend uses a highly optimized Cache-Aside pattern; whenever a user updates a preference, the cache is instantly invalidated and real-time Socket.io events (`settings:sync`, `privacy:updated`, etc.) are broadcasted to seamlessly update the UI across all of the user's connected devices. A strict rate limit is applied to these endpoints (Max 20 updates per 15 minutes) to prevent database abuse.

---

### Get User Settings
**Endpoint:** `GET /api/v1/settings`
**Auth Required:** Yes
**Description:** Retrieves the complete, sanitized settings document for the authenticated user. Automatically generates a baseline default record if the user is fetching settings for the very first time.

**Success Response (200 OK):** 
Returns the full settings object (Privacy, Notifications, Chat, Appearance, Security, Data & Storage) wrapped in the standard success payload.

---

### Update Privacy Settings
**Endpoint:** `PATCH /api/v1/settings/privacy`
**Auth Required:** Yes
**Description:** Updates the authenticated user's privacy and visibility preferences. Emits real-time socket events to update online/offline presence for contacts if visibility changes.

**Request Body (JSON):**
*Note: All fields are optional. Send only the fields you wish to update.*

| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `showOnlineStatus` | `string` | Must be exactly: `"everyone"`, `"contacts"`, or `"nobody"`. |
| `showLastSeen` | `string` | Must be exactly: `"everyone"`, `"contacts"`, or `"nobody"`. |
| `readReceipts` | `boolean` | `true` or `false`. |
| `profilePhotoVisibility` | `string` | Must be exactly: `"everyone"`, `"contacts"`, or `"nobody"`. |
| `bioVisibility` | `string` | Must be exactly: `"everyone"`, `"contacts"`, or `"nobody"`. |
| `groupInvites` | `string` | Must be exactly: `"everyone"`, `"contacts"`, or `"nobody"`. |
| `friendRequests` | `string` | Must be exactly: `"everyone"`, `"contacts"`, or `"nobody"`. |
| `messageRequests` | `string` | Must be exactly: `"everyone"`, `"contacts"`, or `"nobody"`. |
| `disappearingMessagesDefault` | `string` | Must be exactly: `"off"`, `"24h"`, `"7d"`, or `"90d"`. |

**Success Response (200 OK):** 
Returns the newly updated `privacy` object wrapped in the standard success payload.

---

### Update Notification Settings
**Endpoint:** `PATCH /api/v1/settings/notifications`
**Auth Required:** Yes
**Description:** Updates the user's notification delivery preferences.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `pushNotifications` | `boolean` | Master toggle for push alerts. |
| `messageNotifications` | `boolean` | Toggle for individual chat alerts. |
| `groupNotifications` | `boolean` | Toggle for group chat alerts. |
| `mentionNotifications` | `boolean` | Toggle for @mention alerts. |
| `emailNotifications` | `boolean` | Toggle for email digests. |
| `securityAlerts` | `boolean` | Toggle for account/login alerts. |
| `reEngagementEmails` | `boolean` | Toggle 7-day inactivity and activity digest emails. |
| `sound` | `boolean` | Toggle app notification sounds. |
| `vibration` | `boolean` | Toggle device vibration. |
| `showPreview` | `boolean` | Toggle message preview in push alerts. |

**Success Response (200 OK):** 
Returns the newly updated `notifications` object wrapped in the standard success payload.

---

### Update Chat Settings
**Endpoint:** `PATCH /api/v1/settings/chat`
**Auth Required:** Yes
**Description:** Updates the user's chat display and media auto-download preferences.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `autoDownloadImages` | `boolean` | Toggle auto-download for images. |
| `autoDownloadVideos` | `boolean` | Toggle auto-download for videos. |
| `autoDownloadDocuments` | `boolean` | Toggle auto-download for docs. |
| `autoDownloadAudio` | `boolean` | Toggle auto-download for voice notes. |
| `enterToSend` | `boolean` | Toggle Enter key to send messages. |
| `typingIndicators` | `boolean` | Toggle visibility of typing status. |
| `linkPreview` | `boolean` | Toggle rich URL previews. |
| `wallpaper` | `string` | Must be a valid URI string (Max 500 chars) or a default preset. |
| `fontSize` | `string` | Must be exactly: `"small"`, `"medium"`, or `"large"`. |

**Success Response (200 OK):** 
Returns the newly updated `chat` object wrapped in the standard success payload.

---

### Update Appearance Settings
**Endpoint:** `PATCH /api/v1/settings/appearance`
**Auth Required:** Yes
**Description:** Updates the application UI theme, language, and clock format.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `theme` | `string` | Must be exactly: `"light"`, `"dark"`, or `"system"`. |
| `language` | `string` | Must be exactly: `"en"`, `"hi"`, `"fr"`, or `"de"`. |
| `timeFormat` | `string` | Must be exactly: `"12hr"` or `"24hr"`. |

**Success Response (200 OK):** 
Returns the newly updated `appearance` object wrapped in the standard success payload.

---

### Update Security Settings
**Endpoint:** `PATCH /api/v1/settings/security`
**Auth Required:** Yes
**Description:** Updates security rules and session behaviors.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `twoFactorEnabled` | `boolean` | Master toggle for 2FA. |
| `loginAlerts` | `boolean` | Toggle alerts for new device logins. |
| `deviceNotifications` | `boolean` | Toggle trusted device notifications. |
| `sessionTimeout` | `string` | Must be exactly: `"immediately"`, `"1min"`, `"15min"`, or `"never"`. |

**Success Response (200 OK):** 
Returns the newly updated `security` object wrapped in the standard success payload.

---

### Update Data & Storage Settings
**Endpoint:** `PATCH /api/v1/settings/data-storage`
**Auth Required:** Yes
**Description:** Updates preferences related to media upload compression and data usage during calls.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `mediaUploadQuality` | `string` | Must be exactly: `"standard"` or `"hd"`. |
| `lowDataUsageCalls` | `boolean` | Toggle data-saver mode for WebRTC. |

**Success Response (200 OK):** 
Returns the newly updated `dataAndStorage` object wrapped in the standard success payload.

---

### Reset Settings to Default
**Endpoint:** `POST /api/v1/settings/reset`
**Auth Required:** Yes
**Description:** Wipes all customized preferences and restores the user's settings document back to the system baseline.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `confirmReset` | `boolean` | Optional safety flag for frontend implementations. |

**Success Response (200 OK):** 
Returns the fully reset, default settings object wrapped in the standard success payload.

---

### Request Data Export
**Endpoint:** `POST /api/v1/settings/export-data`
**Auth Required:** Yes
**Description:** Requests a GDPR-compliant ZIP archive of the user's account data. Initiates a background worker job. A strict 24-hour rate limit/cooldown applies to this endpoint.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `format` | `string` | Optional. Must be exactly: `"json"` or `"html"`. Default: `"json"`. |

**Success Response (202 Accepted):** 
Returns a processing payload with estimated completion details.

**Error Responses:**
* `429 Too Many Requests`: Triggered if a user requests an export while the 24-hour cooldown is still active (`errorCode: "SYS_002"`).

---

## 10. Notification Engine
Base URL: `/api/v1/notifications`

**Important Note for Frontend Developers:**
* **Authentication & IDOR Protection:** All notification routes require an active user session (`Authorization: Bearer <accessToken>`). User ownership is verified on all operations — attempting to fetch, mark read, or delete another user's notification results in a `403 Forbidden` (`errorCode: "UNAUTHORIZED_NOTIFICATION_ACCESS"`).
* **Real-Time WebSockets:** All notification mutations immediately broadcast WebSocket events to the user's private room (`notification:new`, `notification:count_updated`, `notification:read`, `notification:deleted`). Frontends can subscribe to these events to update badges and notification trays in real-time across multiple tabs or devices.
* **Rate Limits:**
  * General feed & unread count: Max 60 requests/minute (`rateLimitMiddleware("notifications")`)
  * Mark-as-read batch operations: Max 60 requests/minute (`rateLimitMiddleware("read_notifications")`)
  * Deletion operations: Max 30 requests/minute (`rateLimitMiddleware("delete_notifications")`)
* **Categories:** `CHAT`, `GROUP`, `ACCOUNT`, `SYSTEM`, `SECURITY`
* **Priorities:** `LOW`, `NORMAL`, `HIGH`, `CRITICAL`
* **Soft Deletion & Retention:** Notification deletions are non-destructive (`isDeleted: true`, `status: "DELETED"`). The background cleanup job automatically removes documents after a 30-day retention period.

---

### Get Paginated Notifications
**Endpoint:** `GET /api/v1/notifications`  
**Auth Required:** Yes  
**Description:** Retrieves the authenticated user's notification feed with rich filtering options including category, delivery status, read status, priority, and date range.

**Query Parameters:**
| Parameter | Type | Validation Rules & Defaults |
| :--- | :--- | :--- |
| `page` | `integer` | Page number. Default: `1`, Min: `1`. |
| `limit` | `integer` | Results per page. Default: `20`, Min: `1`, Max: `100`. |
| `category` | `string` | Optional. Must be one of: `"CHAT"`, `"GROUP"`, `"ACCOUNT"`, `"SYSTEM"`, `"SECURITY"`. |
| `status` | `string` | Optional. Must be one of: `"UNREAD"`, `"READ"`, `"DELETED"`. |
| `isRead` | `boolean` | Optional. Filter by read state (`true` or `false`). |
| `priority` | `string` | Optional. Must be one of: `"LOW"`, `"NORMAL"`, `"HIGH"`, `"CRITICAL"`. |
| `startDate` | `string` | Optional. ISO-8601 start date. |
| `endDate` | `string` | Optional. ISO-8601 end date (must be $\ge$ `startDate`). |
| `sortBy` | `string` | Optional. `"createdAt"` or `"priority"`. Default: `"createdAt"`. |
| `sortOrder` | `string` | Optional. `"asc"` or `"desc"`. Default: `"desc"`. |
| `includeDeleted` | `boolean` | Optional. Default: `false`. Whether to include soft-deleted notifications. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Notifications retrieved successfully.",
  "data": {
    "notifications": [
      {
        "id": "",
        "recipientId": "",
        "sender": {
          "id": "",
          "name": "Jane Doe",
          "username": "janedoe",
          "avatar": null
        },
        "type": "new_message",
        "category": "CHAT",
        "priority": "NORMAL",
        "status": "UNREAD",
        "title": "New Message from Jane Doe",
        "body": "Hey, are we still meeting today?",
        "targetId": null,
        "targetModel": null,
        "data": {},
        "isRead": false,
        "readAt": null,
        "isDelivered": true,
        "deliveredAt": "2026-09-20T14:20:00.000Z",
        "actionUrl": null,
        "channels": ["in_app"],
        "createdAt": "2026-09-20T14:19:55.000Z",
        "updatedAt": "2026-09-20T14:20:00.000Z"
      }
    ],
    "pagination": {
      "total": 42,
      "page": 1,
      "limit": 20,
      "totalPages": 3,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  }
}
```

---

### Get Unread Notification Count
**Endpoint:** `GET /api/v1/notifications/unread-count`  
**Auth Required:** Yes  
**Description:** Returns the authenticated user's total unread notification count along with a categorized breakdown for badging across individual navigation tabs.

**Query Parameters:**
| Parameter | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `category` | `string` | Optional. Filter badge counter to a specific category (`"CHAT"`, `"GROUP"`, `"ACCOUNT"`, `"SYSTEM"`, `"SECURITY"`). |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Unread notification count retrieved successfully.",
  "data": {
    "unreadCount": 5,
    "categories": {
      "CHAT": 3,
      "GROUP": 1,
      "ACCOUNT": 0,
      "SYSTEM": 0,
      "SECURITY": 1
    }
  }
}
```

---

### Mark All Notifications as Read
**Endpoint:** `PATCH /api/v1/notifications/read-all`  
**Auth Required:** Yes  
**Description:** Marks all unread notifications across the entire inbox as read. Optionally accepts a `category` parameter in the query string or request body to mark only a specific category as read.

**Request Parameters (Query or JSON Body):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `category` | `string` | Optional. Must be one of: `"CHAT"`, `"GROUP"`, `"ACCOUNT"`, `"SYSTEM"`, `"SECURITY"`. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "All notifications marked as read.",
  "data": {
    "success": true
  }
}
```

---

### Batch Mark Selected Notifications as Read
**Endpoint:** `PATCH /api/v1/notifications/read-many`  
**Auth Required:** Yes  
**Description:** Batch marks a specific list of notifications as read (up to 500 at once). Only marks notifications owned by the authenticated user.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `notificationIds` | `string[]` | Required. Array of notification IDs. Min: 1, Max: 500. |
| `category` | `string` | Optional. Must be one of: `"CHAT"`, `"GROUP"`, `"ACCOUNT"`, `"SYSTEM"`, `"SECURITY"`. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Selected notifications marked as read.",
  "data": {
    "count": 3
  }
}
```

**Error Responses:**
* `400 Bad Request`: Empty `notificationIds` array or exceeded 500 IDs (`errorCode: "NO_NOTIFICATIONS_SELECTED"`).
* `429 Too Many Requests`: Rate limit exceeded (`errorCode: "SYS_002"`).

---

## 11. Contact Inquiry Engine
Base URL: `/api/v1/contacts`

### Submit Contact Inquiry
**Endpoint:** `POST /api/v1/contacts`  
**Auth Required:** No (Public; CSRF `x-csrf-token` required)  
**Rate Limit:** `contact` (`5` requests per `15` minutes per IP)  
**Description:** Submits a public Contact Us inquiry, persists the record, and dispatches an email notification via the contact event pipeline.

---

## Additional Phase Endpoints (E2EE, Saved Contacts & Group Invite Preview)

### User Saved Contacts & E2EE Keys (`/api/v1/users`)
* **Get Saved Contacts:** `GET /api/v1/users/contacts` — Auth required. Returns paginated saved contacts.
* **Save / Remove Contact:** `POST /api/v1/users/:id/contact` and `DELETE /api/v1/users/:id/contact` — Auth required. Adds or removes a user from saved contacts.
* **Publish Public Key:** `PUT /api/v1/users/me/keys` — Auth required. Publishes the user's ECDH P-256 SPKI public key.
* **Save / Fetch Encrypted Key Backup:** `PUT /api/v1/users/me/key-backup` and `GET /api/v1/users/me/key-backup` — Auth required. Stores or retrieves the passphrase-encrypted private key backup blob.
* **Fetch Peer Public Key:** `GET /api/v1/users/:id/public-key` — Auth required. Retrieves another user's SPKI public key for ECDH shared-secret derivation.

### Group Invite Preview & E2EE Room Keys (`/api/v1/groups`)
* **Preview Group Invite:** `GET /api/v1/groups/invite/:inviteCode` — Auth required. Returns group preview metadata for an invite code prior to joining.
* **Fetch / Save Group E2EE Keys:** `GET /api/v1/groups/:groupId/keys` and `PUT /api/v1/groups/:groupId/keys` — Auth required. Retrieves or stores encrypted group room keys for group members.

### Encrypted Binary Media Upload (`/api/v1/uploads`)
* **Upload Encrypted Media:** `POST /api/v1/uploads/encrypted-media` — Auth required. Multipart `FormData` key: `media` (`application/octet-stream`, stored as raw resource).

### Clear All Notifications
**Endpoint:** `DELETE /api/v1/notifications/clear-all`  
**Auth Required:** Yes  
**Description:** Soft-deletes all notifications from the user's inbox tray, optionally restricted to a specific category.

**Query Parameters:**
| Parameter | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `category` | `string` | Optional. Must be one of: `"CHAT"`, `"GROUP"`, `"ACCOUNT"`, `"SYSTEM"`, `"SECURITY"`. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Selected notifications deleted successfully.",
  "data": {
    "clearedCount": 10
  }
}
```

**Error Responses:**
* `429 Too Many Requests`: Rate limit exceeded for deletion actions (`errorCode: "SYS_002"`).

---

### Batch Delete Selected Notifications
**Endpoint:** `DELETE /api/v1/notifications/delete-many`  
**Auth Required:** Yes  
**Description:** Soft-deletes multiple selected notifications in batch (up to 500 items). Enforces user ownership.

**Request Body (JSON):**
| Field | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `notificationIds` | `string[]` | Required. Array of notification IDs. Min: 1, Max: 500. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Selected notifications deleted successfully.",
  "data": {
    "count": 4
  }
}
```

**Error Responses:**
* `400 Bad Request`: Empty `notificationIds` array or invalid ID format (`errorCode: "NO_NOTIFICATIONS_SELECTED"`).
* `429 Too Many Requests`: Rate limit exceeded (`errorCode: "SYS_002"`).

---

## 11. Contact Inquiry Engine
Base URL: `/api/v1/contacts`

### Submit Contact Inquiry
**Endpoint:** `POST /api/v1/contacts`  
**Auth Required:** No (Public; CSRF `x-csrf-token` required)  
**Rate Limit:** `contact` (`5` requests per `15` minutes per IP)  
**Description:** Submits a public Contact Us inquiry, persists the record, and dispatches an email notification via the contact event pipeline.

---

## Additional Phase Endpoints (E2EE, Saved Contacts & Group Invite Preview)

### User Saved Contacts & E2EE Keys (`/api/v1/users`)
* **Get Saved Contacts:** `GET /api/v1/users/contacts` — Auth required. Returns paginated saved contacts.
* **Save / Remove Contact:** `POST /api/v1/users/:id/contact` and `DELETE /api/v1/users/:id/contact` — Auth required. Adds or removes a user from saved contacts.
* **Publish Public Key:** `PUT /api/v1/users/me/keys` — Auth required. Publishes the user's ECDH P-256 SPKI public key.
* **Save / Fetch Encrypted Key Backup:** `PUT /api/v1/users/me/key-backup` and `GET /api/v1/users/me/key-backup` — Auth required. Stores or retrieves the passphrase-encrypted private key backup blob.
* **Fetch Peer Public Key:** `GET /api/v1/users/:id/public-key` — Auth required. Retrieves another user's SPKI public key for ECDH shared-secret derivation.

### Group Invite Preview & E2EE Room Keys (`/api/v1/groups`)
* **Preview Group Invite:** `GET /api/v1/groups/invite/:inviteCode` — Auth required. Returns group preview metadata for an invite code prior to joining.
* **Fetch / Save Group E2EE Keys:** `GET /api/v1/groups/:groupId/keys` and `PUT /api/v1/groups/:groupId/keys` — Auth required. Retrieves or stores encrypted group room keys for group members.

### Encrypted Binary Media Upload (`/api/v1/uploads`)
* **Upload Encrypted Media:** `POST /api/v1/uploads/encrypted-media` — Auth required. Multipart `FormData` key: `media` (`application/octet-stream`, stored as raw resource).

### Get Single Notification Details
**Endpoint:** `GET /api/v1/notifications/:notificationId`  
**Auth Required:** Yes  
**Description:** Retrieves full details of a specific notification by its ID. Enforces strict IDOR protection.

**URL Parameters:**
| Parameter | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `notificationId` | `string` | Required. Unique notification ID string. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Notification retrieved successfully.",
  "data": {
    "id": "",
    "recipientId": "",
    "sender": {
      "id": "",
      "name": "Jane Doe",
      "username": "janedoe",
      "avatar": null
    },
    "type": "new_message",
    "category": "CHAT",
    "priority": "NORMAL",
    "status": "UNREAD",
    "title": "New Message from Jane Doe",
    "body": "Hey, are we still meeting today?",
    "targetId": null,
    "targetModel": null,
    "data": {},
    "isRead": false,
    "readAt": null,
    "isDelivered": true,
    "deliveredAt": "2026-09-20T14:20:00.000Z",
    "actionUrl": null,
    "channels": ["in_app"],
    "createdAt": "2026-09-20T14:19:55.000Z",
    "updatedAt": "2026-09-20T14:20:00.000Z"
  }
}
```

**Error Responses:**
* `403 Forbidden`: `errorCode: "UNAUTHORIZED_NOTIFICATION_ACCESS"` (`NTF_003`) — User does not own this notification.
* `404 Not Found`: `errorCode: "NOTIFICATION_NOT_FOUND"` (`NTF_001`) — Notification does not exist or has been deleted.

---

### Mark Single Notification as Read
**Endpoint:** `PATCH /api/v1/notifications/:notificationId/read`  
**Auth Required:** Yes  
**Description:** Marks a single notification as read, sets `readAt` timestamp, syncs `status: "READ"`, and emits a real-time badge count update.

**URL Parameters:**
| Parameter | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `notificationId` | `string` | Required. Unique notification ID string. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Notification marked as read.",
  "data": {
    "id": "",
    "recipientId": "",
    "type": "new_message",
    "category": "CHAT",
    "priority": "NORMAL",
    "status": "READ",
    "title": "New Message from Jane Doe",
    "body": "Hey, are we still meeting today?",
    "isRead": true,
    "readAt": "2026-09-20T14:22:00.000Z",
    "isDelivered": true,
    "deliveredAt": "2026-09-20T14:20:00.000Z",
    "createdAt": "2026-09-20T14:19:55.000Z",
    "updatedAt": "2026-09-20T14:22:00.000Z"
  }
}
```

**Error Responses:**
* `400 Bad Request`: `errorCode: "NOTIFICATION_ALREADY_READ"` (`NTF_002`) — Notification is already marked as read.
* `403 Forbidden`: `errorCode: "UNAUTHORIZED_NOTIFICATION_ACCESS"` (`NTF_003`) — User does not own this notification.
* `404 Not Found`: `errorCode: "NOTIFICATION_NOT_FOUND"` (`NTF_001`) — Notification does not exist.

---

### Soft-Delete Single Notification
**Endpoint:** `DELETE /api/v1/notifications/:notificationId`  
**Auth Required:** Yes  
**Description:** Soft-deletes a specific notification from the inbox. Broadcasts a real-time deletion event to all connected devices.

**URL Parameters:**
| Parameter | Type | Validation Rules & Constraints |
| :--- | :--- | :--- |
| `notificationId` | `string` | Required. Unique notification ID string. |

**Success Response (200 OK):**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Notification deleted successfully.",
  "data": {
    "deletedNotificationId": ""
  }
}
```

**Error Responses:**
* `403 Forbidden`: `errorCode: "UNAUTHORIZED_NOTIFICATION_ACCESS"` (`NTF_003`) — User does not own this notification.
* `404 Not Found`: `errorCode: "NOTIFICATION_NOT_FOUND"` (`NTF_001`) — Notification not found.
* `429 Too Many Requests`: Rate limit exceeded (`errorCode: "SYS_002"`).

---

## 11. Contact Inquiry Engine
Base URL: `/api/v1/contacts`

### Submit Contact Inquiry
**Endpoint:** `POST /api/v1/contacts`  
**Auth Required:** No (Public; CSRF `x-csrf-token` required)  
**Rate Limit:** `contact` (`5` requests per `15` minutes per IP)  
**Description:** Submits a public Contact Us inquiry, persists the record, and dispatches an email notification via the contact event pipeline.

---

## Additional Phase Endpoints (E2EE, Saved Contacts & Group Invite Preview)

### User Saved Contacts & E2EE Keys (`/api/v1/users`)
* **Get Saved Contacts:** `GET /api/v1/users/contacts` — Auth required. Returns paginated saved contacts.
* **Save / Remove Contact:** `POST /api/v1/users/:id/contact` and `DELETE /api/v1/users/:id/contact` — Auth required. Adds or removes a user from saved contacts.
* **Publish Public Key:** `PUT /api/v1/users/me/keys` — Auth required. Publishes the user's ECDH P-256 SPKI public key.
* **Save / Fetch Encrypted Key Backup:** `PUT /api/v1/users/me/key-backup` and `GET /api/v1/users/me/key-backup` — Auth required. Stores or retrieves the passphrase-encrypted private key backup blob.
* **Fetch Peer Public Key:** `GET /api/v1/users/:id/public-key` — Auth required. Retrieves another user's SPKI public key for ECDH shared-secret derivation.

### Group Invite Preview & E2EE Room Keys (`/api/v1/groups`)
* **Preview Group Invite:** `GET /api/v1/groups/invite/:inviteCode` — Auth required. Returns group preview metadata for an invite code prior to joining.
* **Fetch / Save Group E2EE Keys:** `GET /api/v1/groups/:groupId/keys` and `PUT /api/v1/groups/:groupId/keys` — Auth required. Retrieves or stores encrypted group room keys for group members.

### Encrypted Binary Media Upload (`/api/v1/uploads`)
* **Upload Encrypted Media:** `POST /api/v1/uploads/encrypted-media` — Auth required. Multipart `FormData` key: `media` (`application/octet-stream`, stored as raw resource).
