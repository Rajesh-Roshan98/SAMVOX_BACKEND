const notificationRouter = require("../../src/routes/notificationRoutes");
const { readNotificationLimiter, deleteNotificationLimiter } = require("../../src/middleware/rateLimitMiddleware");

describe("SEC-RATE-001: Notification Routes Rate Limiting Attachment", () => {
  // Helper to extract middleware function names/references for a given method and path
  const getRouteMiddlewares = (path, method) => {
    const routeLayer = notificationRouter.stack.find(
      (layer) => layer.route && layer.route.path === path && layer.route.methods[method.toLowerCase()]
    );
    if (!routeLayer) {
      throw new Error(`Route [${method.toUpperCase()} ${path}] not found in notification router stack`);
    }
    return routeLayer.route.stack.map((s) => s.handle);
  };

  it("should have readNotificationLimiter attached to PATCH /read-all", () => {
    const middlewares = getRouteMiddlewares("/read-all", "patch");
    expect(middlewares).toContain(readNotificationLimiter);
    // Ensure limiter is first route middleware before validator and controller
    expect(middlewares[0]).toBe(readNotificationLimiter);
  });

  it("should have readNotificationLimiter attached to PATCH /:notificationId/read", () => {
    const middlewares = getRouteMiddlewares("/:notificationId/read", "patch");
    expect(middlewares).toContain(readNotificationLimiter);
    expect(middlewares[0]).toBe(readNotificationLimiter);
  });

  it("should preserve readNotificationLimiter on PATCH /read-many", () => {
    const middlewares = getRouteMiddlewares("/read-many", "patch");
    expect(middlewares).toContain(readNotificationLimiter);
    expect(middlewares[0]).toBe(readNotificationLimiter);
  });

  it("should preserve deleteNotificationLimiter on DELETE /clear-all", () => {
    const middlewares = getRouteMiddlewares("/clear-all", "delete");
    expect(middlewares).toContain(deleteNotificationLimiter);
    expect(middlewares[0]).toBe(deleteNotificationLimiter);
  });

  it("should preserve deleteNotificationLimiter on DELETE /delete-many", () => {
    const middlewares = getRouteMiddlewares("/delete-many", "delete");
    expect(middlewares).toContain(deleteNotificationLimiter);
    expect(middlewares[0]).toBe(deleteNotificationLimiter);
  });
});
