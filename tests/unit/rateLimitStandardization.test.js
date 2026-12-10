const fs = require("fs");
const path = require("path");
const {
  rateLimitMiddleware,
  authLimiter,
  otpLimiter,
  passwordResetLimiter,
  sessionLimiter,
  healthLimiter,
  messageLimiter,
  chatLimiter,
  uploadLimiter,
  profileLimiter,
  groupLimiter,
  userLimiter,
  settingsLimiter,
  dataExportLimiter,
  notificationLimiter,
  readNotificationLimiter,
  deleteNotificationLimiter,
} = require("../../src/middleware/rateLimitMiddleware");

// Import all routers
const authRouter = require("../../src/routes/authRoutes");
const chatRouter = require("../../src/routes/chatRoutes");
const groupRouter = require("../../src/routes/groupRoutes");
const healthRouter = require("../../src/routes/healthRoutes");
const messageRouter = require("../../src/routes/messageRoutes");
const notificationRouter = require("../../src/routes/notificationRoutes");
const profileRouter = require("../../src/routes/profileRoutes");
const sessionRouter = require("../../src/routes/sessionRoutes");
const settingsRouter = require("../../src/routes/settingsRoutes");
const uploadRouter = require("../../src/routes/uploadRoutes");
const userRouter = require("../../src/routes/userRoutes");

describe("SEC-RATE-STD: Rate Limit Route Standardization Audit & Verification", () => {
  describe("1. Strict Function Identity & Dispatcher Equivalence", () => {
    it("should resolve rateLimitMiddleware('auth') to exports.authLimiter", () => {
      expect(rateLimitMiddleware("auth")).toBe(authLimiter);
    });

    it("should resolve rateLimitMiddleware('otp') to exports.otpLimiter", () => {
      expect(rateLimitMiddleware("otp")).toBe(otpLimiter);
    });

    it("should resolve rateLimitMiddleware('passwordReset') to exports.passwordResetLimiter", () => {
      expect(rateLimitMiddleware("passwordReset")).toBe(passwordResetLimiter);
      expect(rateLimitMiddleware("password_reset")).toBe(passwordResetLimiter);
    });

    it("should resolve rateLimitMiddleware('session') to exports.sessionLimiter", () => {
      expect(rateLimitMiddleware("session")).toBe(sessionLimiter);
    });

    it("should resolve rateLimitMiddleware('health') to exports.healthLimiter", () => {
      expect(rateLimitMiddleware("health")).toBe(healthLimiter);
    });

    it("should resolve rateLimitMiddleware('message') to exports.messageLimiter", () => {
      expect(rateLimitMiddleware("message")).toBe(messageLimiter);
      expect(rateLimitMiddleware("messages")).toBe(messageLimiter);
    });

    it("should resolve rateLimitMiddleware('chat') to exports.chatLimiter", () => {
      expect(rateLimitMiddleware("chat")).toBe(chatLimiter);
      expect(rateLimitMiddleware("chats")).toBe(chatLimiter);
    });

    it("should resolve rateLimitMiddleware('upload') to exports.uploadLimiter", () => {
      expect(rateLimitMiddleware("upload")).toBe(uploadLimiter);
      expect(rateLimitMiddleware("media")).toBe(uploadLimiter);
    });

    it("should resolve rateLimitMiddleware('profile') to exports.profileLimiter", () => {
      expect(rateLimitMiddleware("profile")).toBe(profileLimiter);
    });

    it("should resolve rateLimitMiddleware('group') to exports.groupLimiter", () => {
      expect(rateLimitMiddleware("group")).toBe(groupLimiter);
      expect(rateLimitMiddleware("groups")).toBe(groupLimiter);
    });

    it("should resolve rateLimitMiddleware('user') to exports.userLimiter", () => {
      expect(rateLimitMiddleware("user")).toBe(userLimiter);
      expect(rateLimitMiddleware("users")).toBe(userLimiter);
    });

    it("should resolve rateLimitMiddleware('settings') to exports.settingsLimiter", () => {
      expect(rateLimitMiddleware("settings")).toBe(settingsLimiter);
    });

    it("should resolve rateLimitMiddleware('dataExport') to exports.dataExportLimiter", () => {
      expect(rateLimitMiddleware("dataExport")).toBe(dataExportLimiter);
      expect(rateLimitMiddleware("data_export")).toBe(dataExportLimiter);
    });

    it("should resolve rateLimitMiddleware('notifications') to exports.notificationLimiter", () => {
      expect(rateLimitMiddleware("notifications")).toBe(notificationLimiter);
      expect(rateLimitMiddleware("notification")).toBe(notificationLimiter);
    });

    it("should resolve rateLimitMiddleware('read_notifications') to exports.readNotificationLimiter", () => {
      expect(rateLimitMiddleware("read_notifications")).toBe(readNotificationLimiter);
      expect(rateLimitMiddleware("readNotification")).toBe(readNotificationLimiter);
      expect(rateLimitMiddleware("read_notification")).toBe(readNotificationLimiter);
    });

    it("should resolve rateLimitMiddleware('delete_notifications') to exports.deleteNotificationLimiter", () => {
      expect(rateLimitMiddleware("delete_notifications")).toBe(deleteNotificationLimiter);
      expect(rateLimitMiddleware("deleteNotification")).toBe(deleteNotificationLimiter);
      expect(rateLimitMiddleware("delete_notification")).toBe(deleteNotificationLimiter);
    });
  });

  describe("2. Static Source Code Inspection: No Direct Limiter Imports", () => {
    const routeFiles = [
      "authRoutes.js",
      "chatRoutes.js",
      "groupRoutes.js",
      "healthRoutes.js",
      "messageRoutes.js",
      "notificationRoutes.js",
      "profileRoutes.js",
      "sessionRoutes.js",
      "settingsRoutes.js",
      "uploadRoutes.js",
      "userRoutes.js",
    ];

    const forbiddenDirectImports = [
      "authLimiter",
      "otpLimiter",
      "passwordResetLimiter",
      "sessionLimiter",
      "healthLimiter",
      "messageLimiter",
      "chatLimiter",
      "uploadLimiter",
      "profileLimiter",
      "groupLimiter",
      "userLimiter",
      "settingsLimiter",
      "dataExportLimiter",
    ];

    routeFiles.forEach((file) => {
      it(`${file} should import rateLimitMiddleware and NOT import direct limiters`, () => {
        const filePath = path.join(__dirname, "../../src/routes", file);
        const content = fs.readFileSync(filePath, "utf-8");

        // Must import rateLimitMiddleware
        expect(content).toContain("rateLimitMiddleware");

        // Must NOT destructure any direct limiter
        const importMatch = content.match(/const\s*\{([^}]*)\}\s*=\s*require\([^)]*rateLimitMiddleware[^)]*\)/);
        forbiddenDirectImports.forEach((limiter) => {
          const hasDirectImport = importMatch && new RegExp(`\\b${limiter}\\b`).test(importMatch[1]);
          expect(hasDirectImport).toBeFalsy();
        });
      });
    });
  });

  describe("3. Runtime Route Stack Verification", () => {
    const getRouteMiddlewares = (router, pathName, method) => {
      const layer = router.stack.find(
        (l) => l.route && l.route.path === pathName && l.route.methods[method.toLowerCase()]
      );
      if (!layer) throw new Error(`Route [${method.toUpperCase()} ${pathName}] not found`);
      return layer.route.stack.map((s) => s.handle);
    };

    it("authRoutes /register should contain authLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(authRouter, "/register", "post");
      expect(middlewares).toContain(authLimiter);
    });

    it("authRoutes /verify-email should contain otpLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(authRouter, "/verify-email", "post");
      expect(middlewares).toContain(otpLimiter);
    });

    it("authRoutes /forgot-password should contain passwordResetLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(authRouter, "/forgot-password", "post");
      expect(middlewares).toContain(passwordResetLimiter);
    });

    it("chatRoutes /direct should contain chatLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(chatRouter, "/direct", "post");
      expect(middlewares).toContain(chatLimiter);
    });

    it("groupRoutes / should contain groupLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(groupRouter, "/", "post");
      expect(middlewares).toContain(groupLimiter);
    });

    it("healthRoutes / should contain healthLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(healthRouter, "/", "get");
      expect(middlewares).toContain(healthLimiter);
    });

    it("messageRoutes / should contain messageLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(messageRouter, "/", "post");
      expect(middlewares).toContain(messageLimiter);
    });

    it("profileRoutes /update should contain profileLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(profileRouter, "/update", "patch");
      expect(middlewares).toContain(profileLimiter);
    });

    it("settingsRoutes /export-data should contain dataExportLimiter via dispatcher", () => {
      const middlewares = getRouteMiddlewares(settingsRouter, "/export-data", "post");
      expect(middlewares).toContain(dataExportLimiter);
    });

    it("sessionRoutes router.use should contain sessionLimiter", () => {
      const routerUseLayer = sessionRouter.stack.find((l) => l.handle === sessionLimiter);
      expect(routerUseLayer).toBeDefined();
    });

    it("settingsRoutes mutating routes should contain settingsLimiter via dispatcher (and GET / should not)", () => {
      const privacyMiddlewares = getRouteMiddlewares(settingsRouter, "/privacy", "patch");
      expect(privacyMiddlewares).toContain(settingsLimiter);

      const getMiddlewares = getRouteMiddlewares(settingsRouter, "/", "get");
      expect(getMiddlewares).not.toContain(settingsLimiter);
    });

    it("uploadRoutes router.use should contain uploadLimiter", () => {
      const routerUseLayer = uploadRouter.stack.find((l) => l.handle === uploadLimiter);
      expect(routerUseLayer).toBeDefined();
    });

    it("userRoutes router.use should contain userLimiter", () => {
      const routerUseLayer = userRouter.stack.find((l) => l.handle === userLimiter);
      expect(routerUseLayer).toBeDefined();
    });
  });
});
