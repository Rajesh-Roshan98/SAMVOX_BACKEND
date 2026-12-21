module.exports = {
  openapi: "3.0.0",
  info: {
    title: "SAMVOX API",
    version: "1.0.0",
    description: "SAMVOX (Samvaad + Vox) — Where Conversations Connect. Comprehensive API documentation for authentication, multi-device sessions, messaging, groups, media pipelines, and real-time notifications.",
  },
  servers: [
    {
      url: "http://localhost:5000",
      description: "Local Development Server",
    },
    {
      url: "https://your-backend-domain.com",
      description: "Production Server (Placeholder)",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    parameters: {
      csrfToken: {
        name: "x-csrf-token",
        in: "header",
        required: true,
        schema: {
          type: "string",
        },
        description: "HMAC-signed CSRF double-submit token matching XSRF-TOKEN / __Host-XSRF-TOKEN cookie",
      },
      deviceId: {
        name: "x-device-id",
        in: "header",
        required: false,
        schema: {
          type: "string",
        },
        description: "Persistent client device UUID bound to the active hardware session",
      },
      deviceName: {
        name: "x-device-name",
        in: "header",
        required: false,
        schema: {
          type: "string",
        },
        description: "Human-readable client hardware/browser label",
      },
    },
    schemas: {
      MediaResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string" },
          data: {
            type: "object",
            properties: {
              url: { type: "string" },
              publicId: { type: "string" },
              fileName: { type: "string" },
              mimeType: { type: "string" },
              size: { type: "number" },
              duration: { type: "number" }
            }
          }
        }
      },
      MessageResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Action successful" },
          data: {
            type: "object",
            description: "Message data payload"
          }
        }
      },
      // 🔥 NEW: Generic Chat Response Schema
      ChatResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Chat action successful" },
          data: {
            type: "object",
            description: "Chat data payload"
          }
        }
      },
      // 🔥 NEW: Generic Group Response Schema
      GroupResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Group action successful" },
          data: {
            type: "object",
            description: "Group data payload"
          }
        }
      },
      // 🔥 NEW: Generic User Response Schema
      UserResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "User action successful" },
          data: {
            type: "object",
            description: "User data payload"
          }
        }
      },
      // 🔥 NEW: Generic Settings Response Schema
      SettingsResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Settings action successful" },
          data: {
            type: "object",
            description: "Settings data payload"
          }
        }
      },
      // 🔥 NEW: Generic Auth Response Schema
      AuthResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Authentication successful" },
          data: {
            type: "object",
            description: "Auth and token data payload"
          }
        }
      },
      // 🔥 NEW: Generic Session Response Schema
      SessionResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Session action successful" },
          data: {
            type: "object",
            description: "Session data payload"
          }
        }
      },
      // 🔥 NEW: Generic Notification Response Schema
      NotificationResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Notification action successful" },
          data: {
            type: "object",
            description: "Notification data payload"
          }
        }
      },
      NotificationItem: {
        type: "object",
        properties: {
          id: { type: "string", example: "" },
          recipientId: { type: "string", example: "" },
          sender: {
            type: "object",
            nullable: true,
            properties: {
              id: { type: "string", example: "" },
              name: { type: "string", example: "Jane Doe" },
              username: { type: "string", example: "janedoe" },
              avatar: { type: "string", nullable: true, example: null }
            }
          },
          type: {
            type: "string",
            example: "new_message",
            description: "Notification event type (e.g. new_message, group_invite, security_alert, system_announcement)"
          },
          category: {
            type: "string",
            enum: ["CHAT", "GROUP", "ACCOUNT", "SYSTEM", "SECURITY"],
            example: "CHAT"
          },
          priority: {
            type: "string",
            enum: ["LOW", "NORMAL", "HIGH", "CRITICAL"],
            example: "NORMAL"
          },
          status: {
            type: "string",
            enum: ["UNREAD", "READ", "DELETED"],
            example: "UNREAD"
          },
          title: { type: "string", example: "New Message from Jane Doe" },
          body: { type: "string", example: "Hey, are we still meeting today?" },
          targetId: { type: "string", nullable: true, example: null },
          targetModel: {
            type: "string",
            nullable: true,
            enum: ["User", "Chat", "Message", "Group"],
            example: "Message"
          },
          data: {
            type: "object",
            description: "Custom metadata payload",
            example: {}
          },
          isRead: { type: "boolean", example: false },
          readAt: { type: "string", format: "date-time", nullable: true, example: null },
          isDelivered: { type: "boolean", example: true },
          deliveredAt: { type: "string", format: "date-time", nullable: true, example: "2026-09-20T14:20:00.000Z" },
          createdAt: { type: "string", format: "date-time", example: "2026-09-20T14:19:55.000Z" },
          updatedAt: { type: "string", format: "date-time", example: "2026-09-20T14:20:00.000Z" },
          actionUrl: { type: "string", nullable: true, example: null },
          channels: {
            type: "array",
            items: { type: "string", enum: ["in_app", "push", "email", "sms"] },
            example: ["in_app"]
          }
        }
      },
      NotificationListResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Notifications retrieved successfully." },
          data: {
            type: "object",
            properties: {
              notifications: {
                type: "array",
                items: { $ref: "#/components/schemas/NotificationItem" }
              },
              pagination: {
                type: "object",
                properties: {
                  total: { type: "integer", example: 42 },
                  page: { type: "integer", example: 1 },
                  limit: { type: "integer", example: 20 },
                  totalPages: { type: "integer", example: 3 },
                  hasNextPage: { type: "boolean", example: true },
                  hasPrevPage: { type: "boolean", example: false }
                }
              }
            }
          }
        }
      },
      NotificationSingleResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Notification retrieved successfully." },
          data: { $ref: "#/components/schemas/NotificationItem" }
        }
      },
      NotificationUnreadCountResponse: {
        type: "object",
        properties: {
          success: { type: "boolean", example: true },
          message: { type: "string", example: "Unread notification count retrieved successfully." },
          data: {
            type: "object",
            properties: {
              unreadCount: { type: "integer", example: 5 },
              categories: {
                type: "object",
                properties: {
                  CHAT: { type: "integer", example: 3 },
                  GROUP: { type: "integer", example: 1 },
                  ACCOUNT: { type: "integer", example: 0 },
                  SYSTEM: { type: "integer", example: 0 },
                  SECURITY: { type: "integer", example: 1 }
                }
              }
            }
          }
        }
      },
      ApiError: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string", example: "Human readable error message" },
          errorCode: { type: "string", example: "SYS_001" },
          errors: { 
            type: "array", 
            items: { type: "string" },
            description: "Optional list of detailed validation failures."
          }
        }
      }
    },
    responses: {
      MaintenanceError: {
        description: "Service Unavailable (Maintenance Mode Active)",
        headers: {
          "Retry-After": {
            description: "Number of seconds to wait before retrying the request (RFC 7231).",
            schema: { type: "integer", example: 300 }
          }
        },
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ApiError" }
          }
        }
      }
    }
  },
  security: [{ bearerAuth: [] }],
  
  paths: {
    // ==========================================
    // SYSTEM ROUTES
    // ==========================================
    "/health": {
      get: {
        summary: "System Health & Maintenance Check",
        description: "Public endpoint for load balancers and frontends to verify system status and check if maintenance mode is active.",
        tags: ["System"],
        responses: {
          200: {
            description: "System Operational",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "All systems operational" },
                    data: {
                    type: "object",
                    properties: {
                      status: { type: "string", example: "healthy" },
                      globalMaintenance: { type: "boolean", example: false },
                      disabledModules: { 
                        type: "array", 
                        items: { type: "string" }, 
                        example: [] 
                      },
                      disabledEndpoints: {
                        type: "array", 
                        items: { type: "string" }, 
                        example: [] 
                      },
                      version: { type: "string", example: "1.0.0" },
                      database: { type: "string", example: "Connected" },
                      cache: { type: "string", example: "Connected" },
                      cloudinary: { type: "string", example: "Configured" }
                    }
                  }
                  }
                }
              }
            }
          },
          503: {
            description: "Critical System Degradation (e.g., Database Offline)"
          }
        }
      }
    },

    "/api/v1/csrf-token": {
      get: {
        summary: "Fetch Initial CSRF Token",
        description: "Public bootstrap endpoint for frontend clients to obtain an initial cookie-backed CSRF token.",
        tags: ["System"],
        security: [],
        responses: {
          200: {
            description: "CSRF token generated successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    data: {
                      type: "object",
                      properties: {
                        csrfToken: { type: "string", example: "" }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    },

    "/api/v1/config/client": {
      get: {
        summary: "Fetch Public Client Configuration",
        description: "Returns backend operational constants, pagination defaults, upload limits, validation constraints, supported locales/themes, and the canonical SOCKET_EVENTS dictionary.",
        tags: ["System"],
        security: [],
        responses: {
          200: { description: "Application configuration retrieved successfully" },
          429: { description: "Rate limit exceeded (SYS_002)" }
        }
      }
    },

    // ==========================================
    // AUTHENTICATION ROUTES
    // ==========================================

    "/api/v1/auth/register": {
      post: {
        summary: "Register a new user account",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["username", "email", "password"],
                properties: {
                  name: { type: "string", example: "John Doe" },
                  username: { type: "string", minLength: 3, maxLength: 30, example: "johndoe" },
                  email: { type: "string", format: "email", example: "john@example.com" },
                  password: { type: "string", minLength: 8, maxLength: 128, example: "" }
                }
              }
            }
          }
        },
        responses: {
          201: { description: "User registered successfully; verification OTP dispatched.", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } } },
          400: { description: "Validation error" },
          409: { description: "Email or username already registered" }
        }
      }
    },

    "/api/v1/auth/verify-email": {
      post: {
        summary: "Verify email with OTP",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "otp", "purpose"],
                properties: {
                  email: { type: "string", format: "email" },
                  otp: { type: "string", minLength: 6, maxLength: 6, example: "123456" },
                  purpose: { type: "string", enum: ["EMAIL_VERIFICATION", "PASSWORD_RESET", "TWO_FACTOR", "CHANGE_EMAIL"], example: "EMAIL_VERIFICATION" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Email address verified successfully" },
          400: { description: "Invalid or expired OTP" }
        }
      }
    },

    "/api/v1/auth/resend-otp": {
      post: {
        summary: "Resend verification or reset OTP",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "purpose"],
                properties: {
                  email: { type: "string", format: "email" },
                  purpose: { type: "string", enum: ["EMAIL_VERIFICATION", "PASSWORD_RESET", "TWO_FACTOR", "CHANGE_EMAIL"] }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Verification code sent to email" },
          429: { description: "OTP request rate limit/cooldown active" }
        }
      }
    },

    "/api/v1/auth/login": {
      post: {
        summary: "Authenticate user and initialize device session",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["identifier", "password", "deviceId"],
                properties: {
                  identifier: { type: "string", description: "Email or username", example: "johndoe" },
                  password: { type: "string", example: "" },
                  deviceId: { type: "string", example: "" },
                  deviceName: { type: "string", example: "Chrome on Windows" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Logged in successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } } },
          401: { description: "Invalid credentials" },
          403: { description: "Account unverified, locked, or suspended" }
        }
      }
    },

    "/api/v1/auth/refresh-token": {
      post: {
        summary: "Rotate access and refresh tokens",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["refreshToken", "deviceId"],
                properties: {
                  refreshToken: { type: "string" },
                  deviceId: { type: "string" },
                  deviceName: { type: "string" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Access token refreshed successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } } },
          401: { description: "Invalid or reused refresh token" },
          403: { description: "CSRF session context mismatch" }
        }
      }
    },

    "/api/v1/auth/forgot-password": {
      post: {
        summary: "Initiate password reset OTP",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email"],
                properties: { email: { type: "string", format: "email" } }
              }
            }
          }
        },
        responses: {
          200: { description: "Password reset OTP sent to registered email" },
          429: { description: "Cooldown active" }
        }
      }
    },

    "/api/v1/auth/verify-reset-otp": {
      post: {
        summary: "Verify password reset OTP prior to setting new password",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "otp", "purpose"],
                properties: {
                  email: { type: "string", format: "email" },
                  otp: { type: "string", minLength: 6, maxLength: 6 },
                  purpose: { type: "string", example: "PASSWORD_RESET" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "OTP verified successfully" },
          400: { description: "Invalid or expired OTP" }
        }
      }
    },

    "/api/v1/auth/reset-password": {
      post: {
        summary: "Set a new password using verified OTP",
        tags: ["Auth"],
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "otp", "newPassword"],
                properties: {
                  email: { type: "string", format: "email" },
                  otp: { type: "string", minLength: 6, maxLength: 6 },
                  newPassword: { type: "string", minLength: 8, maxLength: 128 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Password reset successfully; all active sessions terminated" },
          400: { description: "Invalid OTP or weak password" }
        }
      }
    },

    "/api/v1/auth/google": {
      post: {
        summary: "Social authentication via Google OAuth (Phase 3)",
        tags: ["Auth"],
        security: [],
        responses: {
          200: { description: "Authenticated successfully via Google" },
          501: { description: "OAuth functionality arriving in Phase 3" },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/auth/github": {
      post: {
        summary: "Social authentication via GitHub OAuth (Phase 3)",
        tags: ["Auth"],
        security: [],
        responses: {
          200: { description: "Authenticated successfully via GitHub" },
          501: { description: "OAuth functionality arriving in Phase 3" },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/auth/me": {
      get: {
        summary: "Get currently authenticated user identity and context",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Current user profile fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } } },
          401: { description: "Unauthorized" }
        }
      }
    },

    "/api/v1/auth/logout": {
      post: {
        summary: "Log out from the current device",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { deviceId: { type: "string" } }
              }
            }
          }
        },
        responses: {
          200: { description: "Logged out successfully from this device" },
          401: { description: "Unauthorized" }
        }
      }
    },

    "/api/v1/auth/logout-all": {
      post: {
        summary: "Panic Button: Log out from all active devices and disconnect sockets",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Logged out from all active devices successfully" }
        }
      }
    },

    "/api/v1/auth/change-password": {
      post: {
        summary: "Change authenticated user password",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["currentPassword", "newPassword"],
                properties: {
                  currentPassword: { type: "string" },
                  newPassword: { type: "string", minLength: 8, maxLength: 128 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Password changed successfully" },
          400: { description: "Incorrect current password or new password matches old" }
        }
      }
    },

    "/api/v1/auth/account": {
      delete: {
        summary: "Schedule account for 30-day soft-deletion",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["password"],
                properties: {
                  password: { type: "string" },
                  reason: { type: "string", maxLength: 500 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Account deletion scheduled with 30-day grace period" },
          400: { description: "Incorrect password" }
        }
      }
    },

    "/api/v1/auth/google/start": {
      get: {
        summary: "Initiate Google OAuth Redirect Flow",
        description: "Redirects the client to Google's OAuth 2.0 consent screen when ENABLE_OAUTH=true.",
        tags: ["Auth"],
        security: [],
        responses: {
          302: { description: "Redirect to Google OAuth consent screen" },
          503: { description: "OAuth disabled via ENABLE_OAUTH=false (SYS_010)" }
        }
      }
    },

    "/api/v1/auth/google/callback": {
      get: {
        summary: "Google OAuth Callback",
        description: "Handles Google OAuth 2.0 callback, establishes session/cookies, and redirects to CLIENT_URL.",
        tags: ["Auth"],
        security: [],
        responses: {
          302: { description: "Redirect to frontend with session or 2FA challenge" },
          503: { description: "OAuth disabled via ENABLE_OAUTH=false (SYS_010)" }
        }
      }
    },

    "/api/v1/auth/github/start": {
      get: {
        summary: "Initiate GitHub OAuth Redirect Flow",
        description: "Redirects the client to GitHub's OAuth consent screen when ENABLE_OAUTH=true.",
        tags: ["Auth"],
        security: [],
        responses: {
          302: { description: "Redirect to GitHub OAuth consent screen" },
          503: { description: "OAuth disabled via ENABLE_OAUTH=false (SYS_010)" }
        }
      }
    },

    "/api/v1/auth/github/callback": {
      get: {
        summary: "GitHub OAuth Callback",
        description: "Handles GitHub OAuth callback, establishes session/cookies, and redirects to CLIENT_URL.",
        tags: ["Auth"],
        security: [],
        responses: {
          302: { description: "Redirect to frontend with session or 2FA challenge" },
          503: { description: "OAuth disabled via ENABLE_OAUTH=false (SYS_010)" }
        }
      }
    },

    "/api/v1/auth/send-stepup-otp": {
      post: {
        summary: "Send Step-Up Identity Verification OTP",
        description: "Dispatches a 6-digit verification OTP for sensitive actions such as GDPR data export.",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: {
          200: { description: "Step-up OTP sent" },
          429: { description: "OTP cooldown active" }
        }
      }
    },

    "/api/v1/auth/verify-identity": {
      post: {
        summary: "Verify Step-Up Identity",
        description: "Verifies user identity via password or email OTP and returns a short-lived verificationToken.",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["method"],
                properties: {
                  method: { type: "string", enum: ["password", "otp"] },
                  password: { type: "string" },
                  otp: { type: "string", minLength: 6, maxLength: 6 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Identity verified; verificationToken returned" },
          401: { description: "Invalid credentials or OTP" }
        }
      }
    },

    "/api/v1/auth/2fa/enable": {
      post: {
        summary: "Initiate Two-Factor Authentication Setup",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: {
          200: { description: "2FA setup OTP dispatched" },
          503: { description: "2FA disabled via ENABLE_2FA=false (SYS_010)" }
        }
      }
    },

    "/api/v1/auth/2fa/confirm-enable": {
      post: {
        summary: "Confirm Two-Factor Authentication Setup",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["otp"],
                properties: { otp: { type: "string", minLength: 6, maxLength: 6 } }
              }
            }
          }
        },
        responses: {
          200: { description: "2FA enabled successfully" },
          503: { description: "2FA disabled via ENABLE_2FA=false (SYS_010)" }
        }
      }
    },

    "/api/v1/auth/2fa/verify": {
      post: {
        summary: "Verify 2FA Login Challenge",
        tags: ["Auth"],
        security: [],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["mfaToken", "otp"],
                properties: {
                  mfaToken: { type: "string" },
                  otp: { type: "string", minLength: 6, maxLength: 6 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "2FA verified and session issued" },
          503: { description: "2FA disabled via ENABLE_2FA=false (SYS_010)" }
        }
      }
    },

    "/api/v1/auth/2fa/disable": {
      post: {
        summary: "Disable Two-Factor Authentication",
        tags: ["Auth"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: {
          200: { description: "2FA disabled" },
          503: { description: "2FA disabled via ENABLE_2FA=false (SYS_010)" }
        }
      }
    },

    // ==========================================
    // PROFILE ROUTES
    // ==========================================
    
    "/api/v1/profile/me": {
      get: {
        summary: "Get my profile",
        tags: ["Profile"],
        responses: {
          200: { description: "Returns the logged-in user's profile." },
          401: { description: "Unauthorized" },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/profile/update": {
      patch: {
        summary: "Update user profile",
        description: "Updates the logged-in user's public and private profile details.",
        tags: ["Profile"],
        security: [{ bearerAuth: [] }], 
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                minProperties: 1, 
                properties: {
                  name: {
                    type: "string",
                    minLength: 2,
                    maxLength: 50,
                    description: "Allows letters, spaces, hyphens, and apostrophes.",
                    example: "O'Connor Mary-Jane"
                  },
                  username: {
                    type: "string",
                    minLength: 3,
                    maxLength: 30,
                    description: "Alphanumeric and underscores only.",
                    example: "rajesh_123"
                  },
                  bio: {
                    type: "string",
                    maxLength: 150,
                    example: "Full-Stack MERN Developer specializing in anomaly detection."
                  },
                  avatar: {
                    type: "string",
                    format: "uri",
                    maxLength: 500,
                    description: "Must be a valid HTTP/HTTPS URL pointing to Cloudinary or similar storage.",
                    example: "https://res.cloudinary.com/demo/image/upload/avatar.jpg"
                  },
                  coverImage: {
                    type: "string",
                    format: "uri",
                    maxLength: 500,
                    example: "https://res.cloudinary.com/demo/image/upload/cover.jpg"
                  }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Profile updated successfully" },
          400: { description: "Validation failed" },
          409: { description: "Username already exists" },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/profile/avatar": {
      delete: {
        summary: "Delete user avatar",
        tags: ["Profile"],
        responses: {
          200: { description: "Avatar deleted successfully" },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/profile/{username}": {
      get: {
        summary: "Get user by username",
        tags: ["Profile"],
        parameters: [
          {
            name: "username",
            in: "path",
            required: true,
            schema: { type: "string" }
          }
        ],
        responses: {
          200: { description: "Returns the user's public profile" },
          404: { description: "User not found" },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    // ==========================================
    // USER ROUTES (🔥 NEWLY ADDED)
    // ==========================================

    "/api/v1/users/search": {
      get: {
        summary: "Search for users by name or username",
        tags: ["Users"],
        parameters: [
          { name: "query", in: "query", required: true, schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } }
        ],
        responses: {
          200: { description: "Users retrieved successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/recent-contacts": {
      get: {
        summary: "Get paginated recent contacts",
        tags: ["Users"],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } }
        ],
        responses: {
          200: { description: "Recent contacts retrieved successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/suggestions": {
      get: {
        summary: "Get paginated user suggestions",
        tags: ["Users"],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } }
        ],
        responses: {
          200: { description: "User suggestions retrieved successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/presence": {
      patch: {
        summary: "Update custom status message or presence",
        description: "Update presence (online, offline, away, busy) and status message.",
        tags: ["Users"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  presenceStatus: { type: "string", enum: ["online", "offline", "away", "busy"] },
                  statusMessage: { type: "string", maxLength: 100 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Presence status updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/{id}": {
      get: {
        summary: "Get another user's sanitized public profile",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Public profile fetched", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/{id}/presence": {
      get: {
        summary: "Check a specific user's real-time presence",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Presence fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/{id}/mutual-groups": {
      get: {
        summary: "Get mutual groups shared with another user",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" }, description: "Target user ID" },
          { name: "page", in: "query", required: false, schema: { type: "integer", default: 1, minimum: 1 }, description: "Page number for pagination" },
          { name: "limit", in: "query", required: false, schema: { type: "integer", default: 10, minimum: 1, maximum: 50 }, description: "Number of mutual groups per page" }
        ],
        responses: {
          200: { description: "Mutual groups retrieved successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/{id}/block": {
      post: {
        summary: "Block a user",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "User has been blocked.", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      },
      delete: {
        summary: "Unblock a user",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "User has been unblocked.", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/{id}/mute": {
      post: {
        summary: "Mute a user",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "User has been muted.", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      },
      delete: {
        summary: "Unmute a user",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "User has been unmuted.", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    "/api/v1/users/{id}/report": {
      post: {
        summary: "Report a user for moderation",
        tags: ["Users"],
        parameters: [
          { name: "id", in: "path", required: true, schema: { type: "string" } }
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["reason"],
                properties: {
                  reason: { type: "string" },
                  details: { type: "string" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "User has been reported to moderation.", content: { "application/json": { schema: { $ref: "#/components/schemas/UserResponse" } } } }
        }
      }
    },

    // ==========================================
    // CHAT ROUTES 
    // ==========================================
    
    "/api/v1/chats/search": {
      get: {
        summary: "Search Chats",
        description: "Search through the user's active chats. Must be placed above dynamic ID routes.",
        tags: ["Chats"],
        parameters: [
          { name: "query", in: "query", schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Search results fetched", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats": {
      get: {
        summary: "Get User's Chats (Inbox)",
        tags: ["Chats"],
        responses: {
          200: { description: "List of chats fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/direct": {
      post: {
        summary: "Create or Access a Direct Chat",
        tags: ["Chats"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { participantId: { type: "string", required: true, description: "The ID of the user you want to chat with" } }
              }
            }
          }
        },
        responses: {
          201: { description: "Direct chat created or fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}": {
      get: {
        summary: "Get Chat Details",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat details fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      },
      delete: {
        summary: "Delete a Chat",
        description: "Deletes the chat container for the requesting user.",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat deleted successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}/pin": {
      patch: {
        summary: "Pin a Chat",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat pinned successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}/unpin": {
      patch: {
        summary: "Unpin a Chat",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat unpinned successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}/mute": {
      patch: {
        summary: "Mute a Chat",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat muted successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}/unmute": {
      patch: {
        summary: "Unmute a Chat",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat unmuted successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}/archive": {
      patch: {
        summary: "Archive a Chat",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat archived successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}/unarchive": {
      patch: {
        summary: "Unarchive a Chat",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat unarchived successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    "/api/v1/chats/{chatId}/restore": {
      patch: {
        summary: "Restore a Deleted Chat",
        tags: ["Chats"],
        parameters: [{ name: "chatId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Chat restored successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/ChatResponse" } } } }
        }
      }
    },

    // ==========================================
    // MESSAGE ROUTES
    // ==========================================

    "/api/v1/messages/search": {
      get: {
        summary: "Search messages",
        tags: ["Messages"],
        parameters: [
          { name: "query", in: "query", required: true, schema: { type: "string" } },
          { name: "targetId", in: "query", required: true, schema: { type: "string" } },
          { name: "targetModel", in: "query", required: true, schema: { type: "string", enum: ["Chat", "Group"] } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } }
        ],
        responses: {
          200: { description: "Search results fetched", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages": {
      post: {
        summary: "Send a new message",
        tags: ["Messages"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  targetId: { type: "string", required: true },
                  targetModel: { type: "string", enum: ["Chat", "Group"], required: true },
                  content: { type: "string", required: true }
                }
              }
            }
          }
        },
        responses: {
          201: { description: "Message sent successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages/target/{targetId}": {
      get: {
        summary: "Get paginated messages for a chat or group",
        tags: ["Messages"],
        parameters: [
          { name: "targetId", in: "path", required: true, schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 50 } }
        ],
        responses: {
          200: { description: "Messages fetched", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages/{messageId}": {
      get: {
        summary: "Get a single message by ID",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Message fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      },
      delete: {
        summary: "Soft delete a message",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { deletedForEveryone: { type: "boolean", default: false } }
              }
            }
          }
        },
        responses: {
          200: { description: "Message deleted successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages/{messageId}/edit": {
      patch: {
        summary: "Edit an existing message",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { content: { type: "string", required: true } }
              }
            }
          }
        },
        responses: {
          200: { description: "Message edited successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages/{messageId}/seen": {
      patch: {
        summary: "Mark a message as seen",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Message marked as seen", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages/{messageId}/react": {
      post: {
        summary: "Add a reaction to a message",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { emoji: { type: "string", required: true } }
              }
            }
          }
        },
        responses: {
          200: { description: "Reaction added successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      },
      delete: {
        summary: "Remove a reaction from a message",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { emoji: { type: "string", required: true } }
              }
            }
          }
        },
        responses: {
          200: { description: "Reaction removed successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages/{messageId}/pin": {
      patch: {
        summary: "Pin or unpin a message",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { pinned: { type: "boolean", required: true } }
              }
            }
          }
        },
        responses: {
          200: { description: "Message pin status updated", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    "/api/v1/messages/{messageId}/star": {
      patch: {
        summary: "Star or unstar a message",
        tags: ["Messages"],
        parameters: [{ name: "messageId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { starred: { type: "boolean", required: true } }
              }
            }
          }
        },
        responses: {
          200: { description: "Message star status updated", content: { "application/json": { schema: { $ref: "#/components/schemas/MessageResponse" } } } }
        }
      }
    },

    // ==========================================
    // GROUP ROUTES (🔥 NEWLY ADDED)
    // ==========================================

    "/api/v1/groups": {
      get: {
        summary: "Get User Groups",
        tags: ["Groups"],
        responses: {
          200: { description: "List of groups fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      },
      post: {
        summary: "Create a New Group",
        tags: ["Groups"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string", required: true },
                  description: { type: "string" },
                  members: { type: "array", items: { type: "string" }, description: "Array of user IDs to add to the group" },
                  isPublic: { type: "boolean" },
                  allowMemberAdd: { type: "boolean" },
                  allowMemberInvite: { type: "boolean" },
                  allowMemberEditInfo: { type: "boolean" },
                  allowMemberSendMessages: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          201: { description: "Group created successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}": {
      get: {
        summary: "Get Group Details",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Group details fetched", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      },
      put: {
        summary: "Update Group Info",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                  isPublic: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Group updated", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      },
      delete: {
        summary: "Delete a Group",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Group deleted successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/settings": {
      patch: {
        summary: "Update Group Settings",
        description: "Updates specific group permissions like allowing members to send messages or add users.",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  allowMemberAdd: { type: "boolean" },
                  allowMemberInvite: { type: "boolean" },
                  allowMemberEditInfo: { type: "boolean" },
                  allowMemberSendMessages: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Settings updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/stats": {
      get: {
        summary: "Get Group Statistics",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Stats fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/members/search": {
      get: {
        summary: "Search Group Members",
        tags: ["Groups"],
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } }
        ],
        responses: {
          200: { description: "Members searched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/messages/search": {
      get: {
        summary: "Search Messages in a Group",
        tags: ["Groups"],
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } }
        ],
        responses: {
          200: { description: "Messages searched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/members": {
      post: {
        summary: "Add Members to Group",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { userIds: { type: "array", items: { type: "string" } } }
              }
            }
          }
        },
        responses: {
          200: { description: "Members added successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/members/{userId}": {
      delete: {
        summary: "Remove Member from Group",
        tags: ["Groups"],
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "userId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Member removed successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/leave": {
      post: {
        summary: "Leave a Group",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Left the group successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/admins/{userId}/promote": {
      put: {
        summary: "Promote a Member to Admin",
        tags: ["Groups"],
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "userId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Member promoted to Admin", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/admins/{userId}/demote": {
      put: {
        summary: "Demote an Admin to Member",
        tags: ["Groups"],
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "userId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Admin demoted to Member", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/transfer-ownership": {
      put: {
        summary: "Transfer Group Ownership",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { newOwnerId: { type: "string", required: true } }
              }
            }
          }
        },
        responses: {
          200: { description: "Ownership transferred successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/invite": {
      post: {
        summary: "Generate Group Invite Link",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Invite link generated", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      },
      delete: {
        summary: "Revoke Group Invite Link",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Invite link revoked", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/invite/{inviteCode}": {
      post: {
        summary: "Join Group via Invite Link",
        tags: ["Groups"],
        parameters: [{ name: "inviteCode", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Joined the group successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/request": {
      post: {
        summary: "Request to Join Private Group",
        tags: ["Groups"],
        parameters: [{ name: "groupId", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          200: { description: "Join request sent", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/requests/{userId}/approve": {
      put: {
        summary: "Approve a Join Request",
        tags: ["Groups"],
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "userId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Join request approved", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    "/api/v1/groups/{groupId}/requests/{userId}/reject": {
      put: {
        summary: "Reject a Join Request",
        tags: ["Groups"],
        parameters: [
          { name: "groupId", in: "path", required: true, schema: { type: "string" } },
          { name: "userId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Join request rejected", content: { "application/json": { schema: { $ref: "#/components/schemas/GroupResponse" } } } }
        }
      }
    },

    // ==========================================
    // NOTIFICATION ROUTES
    // ==========================================

    "/api/v1/notifications": {
      get: {
        summary: "Get Paginated Notifications",
        description: "Retrieves the authenticated user's notification feed with optional filtering by category, status, priority, read status, and date range.",
        tags: ["Notifications"],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1, minimum: 1 }, description: "Page number" },
          { name: "limit", in: "query", schema: { type: "integer", default: 20, minimum: 1, maximum: 100 }, description: "Number of notifications per page" },
          { name: "category", in: "query", schema: { type: "string", enum: ["CHAT", "GROUP", "ACCOUNT", "SYSTEM", "SECURITY"] }, description: "Filter by functional category" },
          { name: "status", in: "query", schema: { type: "string", enum: ["UNREAD", "READ", "DELETED"] }, description: "Filter by status" },
          { name: "isRead", in: "query", schema: { type: "boolean" }, description: "Filter by read state" },
          { name: "priority", in: "query", schema: { type: "string", enum: ["LOW", "NORMAL", "HIGH", "CRITICAL"] }, description: "Filter by priority level" },
          { name: "startDate", in: "query", schema: { type: "string", format: "date-time" }, description: "ISO start date filter" },
          { name: "endDate", in: "query", schema: { type: "string", format: "date-time" }, description: "ISO end date filter" },
          { name: "sortBy", in: "query", schema: { type: "string", enum: ["createdAt", "priority"], default: "createdAt" }, description: "Field to sort by" },
          { name: "sortOrder", in: "query", schema: { type: "string", enum: ["asc", "desc"], default: "desc" }, description: "Sort direction" },
          { name: "includeDeleted", in: "query", schema: { type: "boolean", default: false }, description: "Whether to include soft-deleted notifications" }
        ],
        responses: {
          200: {
            description: "Notifications retrieved successfully",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NotificationListResponse" } } }
          },
          400: {
            description: "Invalid query parameters",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          401: {
            description: "Unauthorized - missing or invalid JWT session",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          429: {
            description: "Rate limit exceeded (60 requests/min)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/notifications/unread-count": {
      get: {
        summary: "Get Unread Notification Count",
        description: "Retrieves the user's total unread notification badge count and optional per-category breakdown.",
        tags: ["Notifications"],
        parameters: [
          { name: "category", in: "query", schema: { type: "string", enum: ["CHAT", "GROUP", "ACCOUNT", "SYSTEM", "SECURITY"] }, description: "Optional category filter" }
        ],
        responses: {
          200: {
            description: "Unread count retrieved successfully",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NotificationUnreadCountResponse" } } }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          429: {
            description: "Rate limit exceeded",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/notifications/read-all": {
      patch: {
        summary: "Mark All Notifications as Read",
        description: "Marks all unread notifications in the user's inbox as read across all categories, or filtered by a specific category.",
        tags: ["Notifications"],
        parameters: [
          { name: "category", in: "query", schema: { type: "string", enum: ["CHAT", "GROUP", "ACCOUNT", "SYSTEM", "SECURITY"] }, description: "Optional category filter via query string" }
        ],
        requestBody: {
          required: false,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  category: { type: "string", enum: ["CHAT", "GROUP", "ACCOUNT", "SYSTEM", "SECURITY"], description: "Optional category filter via request body" }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: "All notifications marked as read",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "All notifications marked as read." },
                    data: {
                      type: "object",
                      properties: {
                        success: { type: "boolean", example: true }
                      }
                    }
                  }
                }
              }
            }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/notifications/read-many": {
      patch: {
        summary: "Mark Multiple Notifications as Read",
        description: "Batch operation to mark up to 500 selected notifications as read.",
        tags: ["Notifications"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["notificationIds"],
                properties: {
                  notificationIds: {
                    type: "array",
                    items: { type: "string", example: "" },
                    minItems: 1,
                    maxItems: 500,
                    description: "Array of notification IDs"
                  },
                  category: {
                    type: "string",
                    enum: ["CHAT", "GROUP", "ACCOUNT", "SYSTEM", "SECURITY"],
                    description: "Optional category constraint"
                  }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: "Selected notifications marked as read",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Selected notifications marked as read." },
                    data: {
                      type: "object",
                      properties: {
                        count: { type: "integer", example: 3 }
                      }
                    }
                  }
                }
              }
            }
          },
          400: {
            description: "Validation error - invalid ID format or array size exceeded",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          429: {
            description: "Rate limit exceeded for read actions (60 requests/min)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/notifications/clear-all": {
      delete: {
        summary: "Clear All Notifications",
        description: "Soft-deletes all notifications from the user's inbox tray, optionally restricted to a specific category.",
        tags: ["Notifications"],
        parameters: [
          { name: "category", in: "query", schema: { type: "string", enum: ["CHAT", "GROUP", "ACCOUNT", "SYSTEM", "SECURITY"] }, description: "Optional category filter" }
        ],
        responses: {
          200: {
            description: "Notifications cleared successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Selected notifications deleted successfully." },
                    data: {
                      type: "object",
                      properties: {
                        clearedCount: { type: "integer", example: 12 }
                      }
                    }
                  }
                }
              }
            }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          429: {
            description: "Rate limit exceeded for deletion actions (30 requests/min)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/notifications/delete-many": {
      delete: {
        summary: "Delete Multiple Notifications",
        description: "Batch operation to soft-delete up to 500 selected notifications.",
        tags: ["Notifications"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["notificationIds"],
                properties: {
                  notificationIds: {
                    type: "array",
                    items: { type: "string", example: "" },
                    minItems: 1,
                    maxItems: 500,
                    description: "Array of notification IDs"
                  }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: "Selected notifications deleted successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean", example: true },
                    message: { type: "string", example: "Selected notifications deleted successfully." },
                    data: {
                      type: "object",
                      properties: {
                        count: { type: "integer", example: 4 }
                      }
                    }
                  }
                }
              }
            }
          },
          400: {
            description: "Validation error - invalid ID format or empty array",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          429: {
            description: "Rate limit exceeded for deletion actions (30 requests/min)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/notifications/{notificationId}": {
      get: {
        summary: "Get Notification Details",
        description: "Retrieves details of a single notification by its MongoDB ObjectId. Enforces strict IDOR ownership checks.",
        tags: ["Notifications"],
        parameters: [
          { name: "notificationId", in: "path", required: true, schema: { type: "string", example: "" }, description: "Notification ID" }
        ],
        responses: {
          200: {
            description: "Notification retrieved successfully",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NotificationSingleResponse" } } }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          403: {
            description: "Forbidden - IDOR check failed: notification belongs to another user (NTF_003)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          404: {
            description: "Notification not found or soft-deleted (NTF_001 / NTF_004)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      },
      delete: {
        summary: "Delete Single Notification",
        description: "Soft-deletes a specific notification by ID and broadcasts real-time deletion event to user's devices.",
        tags: ["Notifications"],
        parameters: [
          { name: "notificationId", in: "path", required: true, schema: { type: "string", example: "" }, description: "Notification ID" }
        ],
        responses: {
          200: {
            description: "Notification deleted successfully",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NotificationResponse" } } }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          403: {
            description: "Forbidden - IDOR check failed (NTF_003)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          404: {
            description: "Notification not found (NTF_001)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          429: {
            description: "Rate limit exceeded (30 requests/min)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/notifications/{notificationId}/read": {
      patch: {
        summary: "Mark Single Notification as Read",
        description: "Marks a specific notification as read, updates readAt timestamp, and triggers real-time socket updates.",
        tags: ["Notifications"],
        parameters: [
          { name: "notificationId", in: "path", required: true, schema: { type: "string", example: "" }, description: "Notification ID" }
        ],
        responses: {
          200: {
            description: "Notification marked as read successfully",
            content: { "application/json": { schema: { $ref: "#/components/schemas/NotificationSingleResponse" } } }
          },
          401: {
            description: "Unauthorized",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          403: {
            description: "Forbidden - IDOR check failed (NTF_003)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          404: {
            description: "Notification not found (NTF_001)",
            content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } }
          },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    // ==========================================
    // SETTINGS ROUTES 
    // ==========================================

    "/api/v1/settings": {
      get: {
        summary: "Get User Settings",
        description: "Retrieves complete settings for the authenticated user.",
        tags: ["Settings"],
        responses: {
          200: { description: "Settings fetched successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/privacy": {
      patch: {
        summary: "Update Privacy Settings",
        description: "Updates the authenticated user's privacy preferences.",
        tags: ["Settings"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  showOnlineStatus: { type: "string" },
                  showLastSeen: { type: "string" },
                  readReceipts: { type: "boolean" },
                  profilePhotoVisibility: { type: "string" },
                  bioVisibility: { type: "string" },
                  groupInvites: { type: "string" },
                  friendRequests: { type: "string" },
                  messageRequests: { type: "string" },
                  disappearingMessagesDefault: { type: "string" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Privacy updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/notifications": {
      patch: {
        summary: "Update Notification Settings",
        description: "Updates the authenticated user's notification preferences.",
        tags: ["Settings"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  pushNotifications: { type: "boolean" },
                  messageNotifications: { type: "boolean" },
                  groupNotifications: { type: "boolean" },
                  mentionNotifications: { type: "boolean" },
                  emailNotifications: { type: "boolean" },
                  securityAlerts: { type: "boolean" },
                  reEngagementEmails: { type: "boolean", description: "Toggle 7-day inactivity and activity digest emails" },
                  sound: { type: "boolean" },
                  vibration: { type: "boolean" },
                  showPreview: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Notification settings updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/chat": {
      patch: {
        summary: "Update Chat Settings",
        description: "Updates the authenticated user's chat display and download preferences.",
        tags: ["Settings"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  autoDownloadImages: { type: "boolean" },
                  autoDownloadVideos: { type: "boolean" },
                  autoDownloadDocuments: { type: "boolean" },
                  autoDownloadAudio: { type: "boolean" },
                  enterToSend: { type: "boolean" },
                  typingIndicators: { type: "boolean" },
                  linkPreview: { type: "boolean" },
                  wallpaper: { type: "string", format: "uri" },
                  fontSize: { type: "string" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Chat settings updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/appearance": {
      patch: {
        summary: "Update Appearance Settings",
        description: "Updates theme, language, and time formatting preferences.",
        tags: ["Settings"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  theme: { type: "string" },
                  language: { type: "string" },
                  timeFormat: { type: "string" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Appearance settings updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/security": {
      patch: {
        summary: "Update Security Settings",
        description: "Updates security, 2FA, and session settings.",
        tags: ["Settings"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  twoFactorEnabled: { type: "boolean" },
                  loginAlerts: { type: "boolean" },
                  deviceNotifications: { type: "boolean" },
                  sessionTimeout: { type: "string" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Security settings updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/reset": {
      post: {
        summary: "Reset Settings to Default",
        description: "Restores all user settings back to their original baseline defaults.",
        tags: ["Settings"],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  confirmReset: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Settings reset to defaults successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/data-storage": {
      patch: {
        summary: "Update Data & Storage Settings",
        description: "Updates data usage limits and media upload quality.",
        tags: ["Settings"],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  mediaUploadQuality: { type: "string" },
                  lowDataUsageCalls: { type: "boolean" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Data & storage settings updated successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    "/api/v1/settings/export-data": {
      post: {
        summary: "Request Data Export",
        description: "Requests a GDPR-compliant archive of user data (with a 24-hour rate limit).",
        tags: ["Settings"],
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: {
                  format: { type: "string", example: "json" }
                }
              }
            }
          }
        },
        responses: {
          202: { description: "Data export process initiated", content: { "application/json": { schema: { $ref: "#/components/schemas/SettingsResponse" } } } }
        }
      }
    },

    // ==========================================
    // SESSION ROUTES
    // ==========================================

    "/api/v1/sessions": {
      get: {
        summary: "Get All Active Device Sessions",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Active sessions retrieved successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SessionResponse" } } } }
        }
      },
      delete: {
        summary: "Revoke all sessions (Logout everywhere)",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "All active device sessions terminated successfully" }
        }
      }
    },

    "/api/v1/sessions/current": {
      get: {
        summary: "Get Current Device Session Details",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Current device session details retrieved", content: { "application/json": { schema: { $ref: "#/components/schemas/SessionResponse" } } } }
        }
      }
    },

    "/api/v1/sessions/history": {
      get: {
        summary: "Get Paginated Session History",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", default: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", default: 20 } }
        ],
        responses: {
          200: { description: "Session audit history retrieved", content: { "application/json": { schema: { $ref: "#/components/schemas/SessionResponse" } } } }
        }
      }
    },

    "/api/v1/sessions/statistics": {
      get: {
        summary: "Get Session Device Analytics & Breakdown",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "Session activity statistics retrieved", content: { "application/json": { schema: { $ref: "#/components/schemas/SessionResponse" } } } }
        }
      }
    },

    "/api/v1/sessions/others": {
      delete: {
        summary: "Log out all other devices except current device",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        responses: {
          200: { description: "All other active device sessions terminated successfully" }
        }
      }
    },

    "/api/v1/sessions/{sessionId}": {
      get: {
        summary: "Get Details of a Specific Device Session",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "sessionId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Session details retrieved successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SessionResponse" } } } },
          404: { description: "Session not found" }
        }
      },
      delete: {
        summary: "Remotely terminate a specific device session",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "sessionId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Device session terminated successfully" },
          403: { description: "Unauthorized to terminate this session" },
          404: { description: "Session not found" }
        }
      }
    },

    "/api/v1/sessions/{sessionId}/name": {
      patch: {
        summary: "Rename a Device Session",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "sessionId", in: "path", required: true, schema: { type: "string" } }
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["deviceName"],
                properties: { deviceName: { type: "string", maxLength: 100, example: "Home MacBook Pro" } }
              }
            }
          }
        },
        responses: {
          200: { description: "Device session renamed successfully", content: { "application/json": { schema: { $ref: "#/components/schemas/SessionResponse" } } } }
        }
      }
    },

    "/api/v1/sessions/{sessionId}/trust": {
      post: {
        summary: "Mark Device as Trusted (2FA Bypass)",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "sessionId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Device marked as trusted" }
        }
      },
      delete: {
        summary: "Remove Trusted Status from Device",
        tags: ["Sessions"],
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: "sessionId", in: "path", required: true, schema: { type: "string" } }
        ],
        responses: {
          200: { description: "Device removed from trusted list" }
        }
      }
    },

    // ==========================================
    // UPLOAD ROUTES
    // ==========================================

    "/api/v1/uploads/avatar": {
      post: {
        summary: "Upload User Avatar",
        tags: ["Uploads"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { avatar: { type: "string", format: "binary" } }
              }
            }
          }
        },
        responses: { 
          200: { description: "Avatar uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/cover": {
      post: {
        summary: "Upload Profile Cover Image",
        tags: ["Uploads"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { coverImage: { type: "string", format: "binary" } }
              }
            }
          }
        },
        responses: { 
          200: { description: "Cover uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/chat-media": {
      post: {
        summary: "Upload Single Chat Media",
        tags: ["Uploads"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { media: { type: "string", format: "binary" } }
              }
            }
          }
        },
        responses: { 
          200: { description: "Chat media uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/voice": {
      post: {
        summary: "Upload Voice Note",
        tags: ["Uploads"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { voiceNote: { type: "string", format: "binary" } }
              }
            }
          }
        },
        responses: { 
          200: { description: "Voice note uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/group-avatar": {
      post: {
        summary: "Upload Group Icon",
        tags: ["Uploads"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { 
                  groupIcon: { type: "string", format: "binary" },
                  groupId: { type: "string", description: "The ID of the group" }
                },
                required: ["groupIcon", "groupId"]
              }
            }
          }
        },
        responses: { 
          200: { description: "Group icon uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/group-avatar/{groupId}": {
      post: {
        summary: "Upload Group Icon (Path Parameter Alias)",
        tags: ["Uploads"],
        parameters: [
          {
            name: "groupId",
            in: "path",
            required: true,
            schema: { type: "string" },
            description: "The ID of the group"
          }
        ],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { 
                  groupIcon: { type: "string", format: "binary" }
                },
                required: ["groupIcon"]
              }
            }
          }
        },
        responses: { 
          200: { description: "Group icon uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/attachment": {
      post: {
        summary: "Upload Document Attachment",
        tags: ["Uploads"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { document: { type: "string", format: "binary" } }
              }
            }
          }
        },
        responses: { 
          200: { description: "Document uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/multiple": {
      post: {
        summary: "Upload Multiple Media Files",
        tags: ["Uploads"],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: { 
                  mediaFiles: { 
                    type: "array", 
                    items: { type: "string", format: "binary" } 
                  } 
                }
              }
            }
          }
        },
        responses: { 
          200: { description: "Multiple files uploaded successfully" },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/uploads/encrypted-media": {
      post: {
        summary: "Upload E2EE Encrypted Binary Media",
        tags: ["Uploads"],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  media: { type: "string", format: "binary" }
                }
              }
            }
          }
        },
        responses: {
          200: { description: "Encrypted media uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/MediaResponse" } } } },
          503: { $ref: "#/components/responses/MaintenanceError" }
        }
      }
    },

    "/api/v1/contacts": {
      post: {
        summary: "Submit Public Contact Inquiry",
        tags: ["Contacts"],
        security: [],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: {
          201: { description: "Contact inquiry submitted" },
          400: { description: "Validation failed" },
          429: { description: "Rate limit exceeded (SYS_002)" }
        }
      }
    },

    "/api/v1/users/contacts": {
      get: {
        summary: "Get Paginated Saved Contacts",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Saved contacts retrieved" } }
      }
    },

    "/api/v1/users/{id}/contact": {
      post: {
        summary: "Save User to Contacts",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: { 200: { description: "Contact saved" } }
      },
      delete: {
        summary: "Remove User from Contacts",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: { 200: { description: "Contact removed" } }
      }
    },

    "/api/v1/users/me/keys": {
      put: {
        summary: "Publish User ECDH P-256 Public Key",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: { 200: { description: "Public key published" } }
      }
    },

    "/api/v1/users/me/key-backup": {
      get: {
        summary: "Fetch Encrypted Private Key Backup",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Encrypted backup retrieved" } }
      },
      put: {
        summary: "Store Encrypted Private Key Backup",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: { 200: { description: "Encrypted backup saved" } }
      }
    },

    "/api/v1/users/{id}/public-key": {
      get: {
        summary: "Fetch Peer ECDH Public Key",
        tags: ["Users"],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Peer public key retrieved" } }
      }
    },

    "/api/v1/groups/{groupId}/keys": {
      get: {
        summary: "Fetch Group E2EE Room Keys",
        tags: ["Groups"],
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: "Group keys retrieved" } }
      },
      put: {
        summary: "Save Group E2EE Room Keys",
        tags: ["Groups"],
        security: [{ bearerAuth: [] }],
        parameters: [{ $ref: "#/components/parameters/csrfToken" }],
        responses: { 200: { description: "Group keys saved" } }
      }
    }
  }
};