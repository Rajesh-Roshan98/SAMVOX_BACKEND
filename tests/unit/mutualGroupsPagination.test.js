const UserRepository = require("../../src/repositories/userRepository");
const UserService = require("../../src/services/userService");
const userController = require("../../src/controllers/userController");
const Group = require("../../src/models/Group");
const User = require("../../src/models/User");
const SettingsRepository = require("../../src/repositories/settingsRepository");

jest.mock("../../src/models/Group");
jest.mock("../../src/models/User");
jest.mock("../../src/repositories/settingsRepository", () => ({
  findByUserId: jest.fn().mockResolvedValue({
    privacy: {
      profilePhotoVisibility: "everyone",
      bioVisibility: "everyone",
    },
  }),
}));

describe("DB-02: Mutual Groups Pagination & Counting Audit", () => {
  const userAId = "507f1f77bcf86cd799439011";
  const userBId = "507f1f77bcf86cd799439022";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. UserRepository.getMutualGroups", () => {
    it("should paginate mutual groups with correct skip, limit, sort, and lean", async () => {
      const mockGroups = [
        { _id: "group1", name: "Group 1", description: "Desc 1", avatar: "av1", membersCount: 5 },
        { _id: "group2", name: "Group 2", description: "Desc 2", avatar: "av2", membersCount: 3 },
      ];

      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue(mockGroups),
      };

      Group.find.mockReturnValue(mockQuery);
      Group.countDocuments.mockResolvedValue(25);

      const result = await UserRepository.getMutualGroups(userAId, userBId, 2, 10);

      expect(Group.find).toHaveBeenCalledWith({
        isDeleted: false,
        "members.user": { $all: [userAId, userBId] },
      });
      expect(mockQuery.select).toHaveBeenCalledWith("_id name description avatar membersCount");
      expect(mockQuery.sort).toHaveBeenCalledWith({ updatedAt: -1 });
      expect(mockQuery.skip).toHaveBeenCalledWith(10); // (page 2 - 1) * 10
      expect(mockQuery.limit).toHaveBeenCalledWith(10);
      expect(Group.countDocuments).toHaveBeenCalledWith({
        isDeleted: false,
        "members.user": { $all: [userAId, userBId] },
      });

      expect(result).toEqual({
        groups: mockGroups,
        total: 25,
        page: 2,
        limit: 10,
        totalPages: 3,
      });
    });

    it("should enforce default page (1) and clamp max limit to 50", async () => {
      const mockQuery = {
        select: jest.fn().mockReturnThis(),
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        lean: jest.fn().mockResolvedValue([]),
      };

      Group.find.mockReturnValue(mockQuery);
      Group.countDocuments.mockResolvedValue(0);

      const result = await UserRepository.getMutualGroups(userAId, userBId, -5, 500);

      expect(mockQuery.skip).toHaveBeenCalledWith(0);
      expect(mockQuery.limit).toHaveBeenCalledWith(50);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
      expect(result.totalPages).toBe(0);
    });
  });

  describe("2. UserRepository.countMutualGroups", () => {
    it("should return the exact count of mutual groups without querying full documents", async () => {
      Group.countDocuments.mockResolvedValue(7);

      const count = await UserRepository.countMutualGroups(userAId, userBId);

      expect(Group.countDocuments).toHaveBeenCalledWith({
        isDeleted: false,
        "members.user": { $all: [userAId, userBId] },
      });
      expect(count).toBe(7);
      expect(Group.find).not.toHaveBeenCalled();
    });
  });

  describe("3. UserService.getMutualGroups", () => {
    it("should sanitize parameters and forward to UserRepository.getMutualGroups", async () => {
      const spyRepo = jest.spyOn(UserRepository, "getMutualGroups").mockResolvedValue({
        groups: [],
        total: 0,
        page: 1,
        limit: 15,
        totalPages: 0,
      });

      const result = await UserService.getMutualGroups(userAId, userBId, "1", "15");

      expect(spyRepo).toHaveBeenCalledWith(userAId, userBId, 1, 15);
      expect(result).toEqual({
        groups: [],
        total: 0,
        page: 1,
        limit: 15,
        totalPages: 0,
      });

      spyRepo.mockRestore();
    });
  });

  describe("4. UserService.getUserPublicProfile", () => {
    it("should use UserRepository.countMutualGroups instead of loading full group documents", async () => {
      const mockUser = {
        _id: userBId,
        username: "testuser",
        name: "Test User",
        avatar: "avatar.png",
        coverImage: "cover.png",
        bio: "Hello world",
        isOnline: true,
        presenceStatus: "online",
        statusMessage: "Active",
        createdAt: new Date(),
      };

      jest.spyOn(UserRepository, "findPublicProfile").mockResolvedValue(mockUser);
      const countSpy = jest.spyOn(UserRepository, "countMutualGroups").mockResolvedValue(3);
      const getSpy = jest.spyOn(UserRepository, "getMutualGroups");

      const profile = await UserService.getUserPublicProfile(userBId, userAId);

      expect(countSpy).toHaveBeenCalledWith(userAId, userBId);
      expect(getSpy).not.toHaveBeenCalled();
      expect(profile.stats.mutualGroupsCount).toBe(3);

      countSpy.mockRestore();
      getSpy.mockRestore();
    });
  });

  describe("5. userController.getMutualGroups", () => {
    it("should extract req.query page and limit and respond with 200 ApiResponse", async () => {
      const mockResult = {
        groups: [{ _id: "g1", name: "Alpha" }],
        total: 1,
        page: 1,
        limit: 10,
        totalPages: 1,
      };

      const spyService = jest.spyOn(UserService, "getMutualGroups").mockResolvedValue(mockResult);

      const req = {
        user: { _id: userAId },
        params: { id: userBId },
        query: { page: "1", limit: "10" },
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };

      await userController.getMutualGroups(req, res);

      expect(spyService).toHaveBeenCalledWith(userAId, userBId, "1", "10");
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          statusCode: 200,
          data: mockResult,
        })
      );

      spyService.mockRestore();
    });
  });
});
