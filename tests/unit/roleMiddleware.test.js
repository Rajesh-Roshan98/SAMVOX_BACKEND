const roleMiddleware = require("../../src/middleware/roleMiddleware");
const { STATUS_CODES, ERROR_CODES, ROLES } = require("../../src/constants");
const PERMISSIONS = require("../../src/permissions/permissions");

describe("INT-03: Role Middleware Architecture & RBAC Verification", () => {
  let req, res, next;

  beforeEach(() => {
    req = {
      user: {
        _id: "507f1f77bcf86cd799439011",
        role: "user",
        isActive: true,
      },
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    next = jest.fn();
  });

  describe("1. roleMiddleware(...allowedRoles) Factory", () => {
    it("should return 401 Unauthorized if req.user is missing", () => {
      req.user = null;
      const middleware = roleMiddleware("admin");

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(STATUS_CODES.UNAUTHORIZED);
      expect(error.errorCode).toBe(ERROR_CODES.AUTH_015);
    });

    it("should return 401 Unauthorized if req.user.role is missing", () => {
      delete req.user.role;
      const middleware = roleMiddleware("admin");

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(STATUS_CODES.UNAUTHORIZED);
      expect(error.errorCode).toBe(ERROR_CODES.AUTH_015);
    });

    it("should return 403 Forbidden if account is inactive (isActive: false)", () => {
      req.user.isActive = false;
      const middleware = roleMiddleware("admin", "user");

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(STATUS_CODES.FORBIDDEN);
      expect(error.errorCode).toBe(ERROR_CODES.AUTH_024);
    });

    it("should return 403 Forbidden if user role is not authorized", () => {
      req.user.role = "user";
      const middleware = roleMiddleware("admin", "moderator");

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(STATUS_CODES.FORBIDDEN);
      expect(error.errorCode).toBe(ERROR_CODES.AUTH_016);
    });

    it("should call next() if user role matches single allowed role", () => {
      req.user.role = "admin";
      const middleware = roleMiddleware("admin");

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("should call next() if user role matches one of multiple variadic arguments", () => {
      req.user.role = "moderator";
      const middleware = roleMiddleware("admin", "moderator");

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("should call next() if allowed roles are provided as an array", () => {
      req.user.role = "admin";
      const middleware = roleMiddleware(["admin", "moderator"]);

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("should call next() if no roles are passed (open route guard)", () => {
      const middleware = roleMiddleware();

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });

  describe("2. roleMiddleware.requirePermission(requiredPermission) Factory", () => {
    it("should return 401 Unauthorized if req.user is missing", () => {
      req.user = null;
      const middleware = roleMiddleware.requirePermission(PERMISSIONS.MANAGE_USERS);

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(STATUS_CODES.UNAUTHORIZED);
      expect(error.errorCode).toBe(ERROR_CODES.AUTH_015);
    });

    it("should return 403 Forbidden if account is inactive", () => {
      req.user.isActive = false;
      req.user.role = "admin";
      const middleware = roleMiddleware.requirePermission(PERMISSIONS.MANAGE_USERS);

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(STATUS_CODES.FORBIDDEN);
      expect(error.errorCode).toBe(ERROR_CODES.AUTH_024);
    });

    it("should return 403 Forbidden if user role lacks the requested permission", () => {
      req.user.role = ROLES.SYSTEM.USER; // Standard user has no system permissions
      const middleware = roleMiddleware.requirePermission(PERMISSIONS.DELETE_ANY_MESSAGE);

      middleware(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error.statusCode).toBe(STATUS_CODES.FORBIDDEN);
      expect(error.errorCode).toBe(ERROR_CODES.AUTH_016);
    });

    it("should call next() if user role has the required permission", () => {
      req.user.role = ROLES.SYSTEM.ADMIN; // Admin has MANAGE_USERS and DELETE_ANY_MESSAGE
      const middleware = roleMiddleware.requirePermission(PERMISSIONS.DELETE_ANY_MESSAGE);

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });

    it("should grant moderator MANAGE_USERS permission", () => {
      req.user.role = ROLES.SYSTEM.MODERATOR;
      const middleware = roleMiddleware.requirePermission(PERMISSIONS.MANAGE_USERS);

      middleware(req, res, next);

      expect(next).toHaveBeenCalledWith();
    });
  });
});
