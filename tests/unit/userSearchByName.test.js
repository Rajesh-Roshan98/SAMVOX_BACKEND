const UserRepository = require("../../src/repositories/userRepository");
const UserService = require("../../src/services/userService");
const userController = require("../../src/controllers/userController");
const userValidation = require("../../src/validations/userValidation");
const User = require("../../src/models/User");
const Settings = require("../../src/models/Settings");

jest.mock("../../src/models/User");
jest.mock("../../src/models/Settings");

describe("User Search by Full Name and Username Audit", () => {
  const currentUserId = "507f1f77bcf86cd799439011";

  beforeEach(() => {
    jest.clearAllMocks();
    User.findById.mockReturnValue({
      lean: jest.fn().mockResolvedValue({ blockedUsers: [], contacts: [] }),
    });
    Settings.find.mockReturnValue({
      lean: jest.fn().mockResolvedValue([{ userId: "user1" }]),
    });
  });

  describe("1. Validation: searchUsersSchema", () => {
    it("should allow search queries with 2 or more characters", () => {
      const { error } = userValidation.searchUsersSchema.validate({
        query: "Ra",
        page: 1,
        limit: 10,
      });
      expect(error).toBeUndefined();
    });

    it("should allow search queries with full names including spaces", () => {
      const { error } = userValidation.searchUsersSchema.validate({
        query: "Rajesh Sharma",
        page: 1,
        limit: 20,
      });
      expect(error).toBeUndefined();
    });

    it("should reject search queries with fewer than 2 characters", () => {
      const { error } = userValidation.searchUsersSchema.validate({
        query: "R",
      });
      expect(error).toBeDefined();
      expect(error.details[0].message).toContain("must be at least 2 characters long");
    });

    it("should reject empty search query", () => {
      const { error } = userValidation.searchUsersSchema.validate({
        query: "",
      });
      expect(error).toBeDefined();
    });
  });

  describe("2. UserRepository.searchUsers", () => {
    it("should build a case-insensitive regex query matching both name and username", async () => {
      const mockUsers = [
        {
          _id: "user1",
          name: "Rajesh Sharma",
          username: "rajesh_s",
          avatar: "avatar1.png",
          isOnline: true,
          presenceStatus: "online",
          statusMessage: "Coding",
        },
      ];

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockUsers),
      };

      User.find.mockReturnValue(mockQuery);
      User.countDocuments.mockResolvedValue(1);

      const result = await UserRepository.searchUsers("Raj", currentUserId, 1, 10);

      expect(User.find).toHaveBeenCalledWith({
        isDeleted: false,
        isActive: { $ne: false },
        blockedUsers: { $ne: currentUserId },
        _id: { $in: ["user1"], $ne: currentUserId, $nin: [] },
        $or: [
          { name: /Raj/i },
          { username: /Raj/i },
        ],
      });

      expect(mockQuery.select).toHaveBeenCalledWith(
        "_id username name avatar isOnline presenceStatus statusMessage"
      );
      expect(mockQuery.sort).toHaveBeenCalledWith({ isOnline: -1, name: 1 });
      expect(mockQuery.skip).toHaveBeenCalledWith(0);
      expect(mockQuery.limit).toHaveBeenCalledWith(10);
      expect(User.countDocuments).toHaveBeenCalledWith({
        isDeleted: false,
        isActive: { $ne: false },
        blockedUsers: { $ne: currentUserId },
        _id: { $in: ["user1"], $ne: currentUserId, $nin: [] },
        $or: [
          { name: /Raj/i },
          { username: /Raj/i },
        ],
      });

      expect(result).toEqual({
        users: mockUsers,
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      });
    });

    it("should properly escape special regex characters in search terms", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      };

      User.find.mockReturnValue(mockQuery);
      User.countDocuments.mockResolvedValue(0);

      // Search term containing regex characters like parentheses, dots, plus signs
      const queryWithSpecialChars = "Dr. Strange (PhD)+1";
      await UserRepository.searchUsers(queryWithSpecialChars, currentUserId, 1, 10);

      const findCallArgs = User.find.mock.calls[0][0];
      expect(findCallArgs.$or[0].name.test("Dr. Strange (PhD)+1")).toBe(true);
      // Ensure it does NOT treat '.' as any character wildcards
      expect(findCallArgs.$or[0].name.test("DrX Strange (PhD)+1")).toBe(false);
    });

    it("should exclude currentUserId if provided so users cannot search themselves", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      };

      User.find.mockReturnValue(mockQuery);
      User.countDocuments.mockResolvedValue(0);

      await UserRepository.searchUsers("Alex", currentUserId, 1, 10);

      const findCallArgs = User.find.mock.calls[0][0];
      expect(findCallArgs._id).toEqual({
        $in: ["user1"],
        $ne: currentUserId,
        $nin: [],
      });
    });

    it("should work when currentUserId is not provided", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      };

      User.find.mockReturnValue(mockQuery);
      User.countDocuments.mockResolvedValue(0);

      await UserRepository.searchUsers("Alex", null, 1, 10);

      const findCallArgs = User.find.mock.calls[0][0];
      expect(findCallArgs._id).toEqual({ $in: ["user1"] });
    });
  });

  describe("3. UserService.searchUsers", () => {
    it("should return mapped search results with sanitized fields", async () => {
      const rawUsers = [
        {
          _id: "user1",
          name: "Anita Roy",
          username: "anita_r",
          avatar: "avatar.png",
          isOnline: true,
          presenceStatus: "online",
          statusMessage: "Available",
        },
        {
          _id: "user2",
          name: "Anita Desai",
          username: undefined, // Optional username
          avatar: "",
          isOnline: false,
          presenceStatus: "offline",
          statusMessage: "",
        },
      ];

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(rawUsers),
      };

      User.find.mockReturnValue(mockQuery);
      User.countDocuments.mockResolvedValue(2);

      const result = await UserService.searchUsers("Anita", currentUserId, 1, 10);

      expect(result.users).toHaveLength(2);
      expect(result.users[0]).toEqual({
        id: "user1",
        name: "Anita Roy",
        username: "anita_r",
        avatar: "avatar.png",
        isOnline: true,
        presenceStatus: "online",
        statusMessage: "Available",
      });
      // User without username should have empty string username in search response
      expect(result.users[1]).toEqual({
        id: "user2",
        name: "Anita Desai",
        username: "",
        avatar: "",
        isOnline: false,
        presenceStatus: "offline",
        statusMessage: "",
      });
      expect(result.total).toBe(2);
      expect(result.totalPages).toBe(1);
    });
  });

  describe("4. UserController.searchUsers", () => {
    it("should handle request and return 200 with standard ApiResponse", async () => {
      const mockResult = {
        users: [
          {
            id: "user1",
            name: "Rajesh Sharma",
            username: "rajesh_s",
            avatar: "avatar1.png",
            isOnline: true,
            presenceStatus: "online",
            statusMessage: "Working",
          },
        ],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      const spyService = jest.spyOn(UserService, "searchUsers").mockResolvedValue(mockResult);

      const req = {
        query: { query: "Rajesh", page: "1", limit: "10" },
        user: { _id: currentUserId },
      };
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await userController.searchUsers(req, res);

      expect(spyService).toHaveBeenCalledWith("Rajesh", currentUserId, "1", "10");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 200,
          success: true,
          data: mockResult,
        })
      );

      spyService.mockRestore();
    });
  });
});
