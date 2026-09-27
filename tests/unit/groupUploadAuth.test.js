const { authorizeGroupIconUpload } = require("../../src/middleware/uploadMiddleware");
const GroupRepository = require("../../src/repositories/groupRepository");
const ApiError = require("../../src/utils/ApiError");
const { STATUS_CODES, ERROR_CODES } = require("../../src/constants");

// Mock GroupRepository
jest.mock("../../src/repositories/groupRepository", () => ({
  findById: jest.fn(),
}));

describe("SEC-01: Group Icon Upload Pre-Authorization Security Verification", () => {
  let req;
  let res;
  let next;

  const validGroupId = "507f1f77bcf86cd799439011";
  const adminUserId = "507f191e810c19729de860ea";
  const regularUserId = "607f191e810c19729de860eb";
  const creatorUserId = "707f191e810c19729de860ec";

  beforeEach(() => {
    jest.clearAllMocks();

    req = {
      user: { _id: adminUserId },
      params: {},
      query: {},
      headers: {},
      body: {},
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    next = jest.fn();
  });

  describe("1. Group ID Input Validation Guard", () => {
    it("should return 400 Bad Request when groupId is missing from params, query, and headers", async () => {
      await authorizeGroupIconUpload(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(ApiError);
      expect(error.statusCode).toBe(STATUS_CODES.BAD_REQUEST);
      expect(error.errorCode).toBe(ERROR_CODES.FILE_003);
      expect(GroupRepository.findById).not.toHaveBeenCalled();
    });

    it("should return 400 Bad Request when groupId is not a 24-character hex ObjectId", async () => {
      req.params.groupId = "invalid-group-id-123";

      await authorizeGroupIconUpload(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(ApiError);
      expect(error.statusCode).toBe(STATUS_CODES.BAD_REQUEST);
      expect(error.errorCode).toBe(ERROR_CODES.GROUP_002);
      expect(GroupRepository.findById).not.toHaveBeenCalled();
    });
  });

  describe("2. Database Existence Verification", () => {
    it("should return 404 Not Found when group does not exist in MongoDB", async () => {
      req.params.groupId = validGroupId;
      GroupRepository.findById.mockResolvedValueOnce(null);

      await authorizeGroupIconUpload(req, res, next);

      expect(GroupRepository.findById).toHaveBeenCalledWith(validGroupId);
      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(ApiError);
      expect(error.statusCode).toBe(STATUS_CODES.NOT_FOUND);
      expect(error.errorCode).toBe(ERROR_CODES.GROUP_001);
    });

    it("should return 404 Not Found when group is soft-deleted", async () => {
      req.params.groupId = validGroupId;
      GroupRepository.findById.mockResolvedValueOnce({
        _id: validGroupId,
        name: "Deleted Group",
        isDeleted: true,
      });

      await authorizeGroupIconUpload(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(ApiError);
      expect(error.statusCode).toBe(STATUS_CODES.NOT_FOUND);
      expect(error.errorCode).toBe(ERROR_CODES.GROUP_001);
    });
  });

  describe("3. Group Admin Authorization Defense (Pre-Multer Interception)", () => {
    it("should return 403 Forbidden when user is a non-admin group member (Multer never reached)", async () => {
      req.user._id = regularUserId;
      req.params.groupId = validGroupId;

      GroupRepository.findById.mockResolvedValueOnce({
        _id: validGroupId,
        name: "Test Group",
        isDeleted: false,
        creator: creatorUserId,
        admins: [adminUserId], // regularUserId is NOT an admin
        members: [{ user: regularUserId }],
      });

      await authorizeGroupIconUpload(req, res, next);

      expect(GroupRepository.findById).toHaveBeenCalledWith(validGroupId);
      expect(next).toHaveBeenCalledTimes(1);
      const error = next.mock.calls[0][0];
      expect(error).toBeInstanceOf(ApiError);
      expect(error.statusCode).toBe(STATUS_CODES.FORBIDDEN);
      expect(error.errorCode).toBe(ERROR_CODES.GROUP_013);
      expect(req.group).toBeUndefined();
    });

    it("should pass authorization when user is in group.admins", async () => {
      req.user._id = adminUserId;
      req.params.groupId = validGroupId;

      const mockGroup = {
        _id: validGroupId,
        name: "Test Group",
        isDeleted: false,
        creator: creatorUserId,
        admins: [adminUserId],
        members: [{ user: adminUserId }],
      };
      GroupRepository.findById.mockResolvedValueOnce(mockGroup);

      await authorizeGroupIconUpload(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith(); // called with no error -> allows proceed to Multer!
      expect(req.group).toBe(mockGroup);
      expect(req.groupId).toBe(validGroupId);
      expect(req.body.groupId).toBe(validGroupId);
    });

    it("should pass authorization when user is the group creator", async () => {
      req.user._id = creatorUserId;
      req.params.groupId = validGroupId;

      const mockGroup = {
        _id: validGroupId,
        name: "Creator Group",
        isDeleted: false,
        creator: creatorUserId,
        admins: [], // Empty admins, but user is creator
        members: [{ user: creatorUserId }],
      };
      GroupRepository.findById.mockResolvedValueOnce(mockGroup);

      await authorizeGroupIconUpload(req, res, next);

      expect(next).toHaveBeenCalledTimes(1);
      expect(next).toHaveBeenCalledWith();
      expect(req.group).toBe(mockGroup);
    });

    it("should extract groupId from query string (?groupId=...) when route param is absent", async () => {
      req.user._id = adminUserId;
      req.query.groupId = validGroupId;

      const mockGroup = {
        _id: validGroupId,
        name: "Query Param Group",
        isDeleted: false,
        creator: creatorUserId,
        admins: [adminUserId],
      };
      GroupRepository.findById.mockResolvedValueOnce(mockGroup);

      await authorizeGroupIconUpload(req, res, next);

      expect(GroupRepository.findById).toHaveBeenCalledWith(validGroupId);
      expect(next).toHaveBeenCalledWith();
      expect(req.group).toBe(mockGroup);
      expect(req.body.groupId).toBe(validGroupId);
    });
  });
});
