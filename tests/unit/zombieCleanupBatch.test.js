const { processUnverifiedZombieAccounts } = require("../../src/jobs/cleanupJob");
const User = require("../../src/models/User");
const Settings = require("../../src/models/Settings");
const Session = require("../../src/models/Session");
const Otp = require("../../src/models/Otp");
const Notification = require("../../src/models/Notification");
const { mediaQueue } = require("../../src/queues/mediaQueue");
const { JOBS } = require("../../src/constants");

// Mock Models
jest.mock("../../src/models/User", () => ({
  find: jest.fn(),
  deleteMany: jest.fn(),
}));

jest.mock("../../src/models/Settings", () => ({
  deleteMany: jest.fn(),
}));

jest.mock("../../src/models/Session", () => ({
  deleteMany: jest.fn(),
}));

jest.mock("../../src/models/Otp", () => ({
  deleteMany: jest.fn(),
}));

jest.mock("../../src/models/Notification", () => ({
  deleteMany: jest.fn(),
}));

// Mock mediaQueue
jest.mock("../../src/queues/mediaQueue", () => ({
  mediaQueue: {
    add: jest.fn().mockResolvedValue({ id: "job-1" }),
  },
}));

describe("SEC-02: Bounded Zombie Account Cleanup Batching Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    User.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Settings.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Session.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Otp.deleteMany.mockResolvedValue({ deletedCount: 0 });
    Notification.deleteMany.mockResolvedValue({ deletedCount: 0 });
  });

  const generateMockUsers = (count, startIndex = 0) =>
    Array.from({ length: count }, (_, i) => ({
      _id: `507f1f77bcf86cd799439${String(startIndex + i).padStart(3, "0")}`,
      avatarPublicId: i % 2 === 0 ? `chat_avatars/u-${startIndex + i}` : undefined,
      coverImagePublicId: i % 3 === 0 ? `cover_images/c-${startIndex + i}` : undefined,
    }));

  it("should terminate cleanly after 1 batch when no zombie accounts exist", async () => {
    const mockQuery = {
      select: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue([]),
    };
    User.find.mockReturnValue(mockQuery);

    const result = await processUnverifiedZombieAccounts(500, 20);

    expect(User.find).toHaveBeenCalledTimes(1);
    expect(mockQuery.limit).toHaveBeenCalledWith(500);
    expect(User.deleteMany).not.toHaveBeenCalled();
    expect(result).toEqual({ purgedCount: 0, backlogRemains: false });
  });

  it("should process a single partial batch (< batchSize) and terminate without looping", async () => {
    const mockUsers = generateMockUsers(50);
    const mockQuery = {
      select: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      lean: jest.fn().mockResolvedValue(mockUsers),
    };
    User.find.mockReturnValue(mockQuery);
    User.deleteMany.mockResolvedValue({ deletedCount: 50 });

    const result = await processUnverifiedZombieAccounts(500, 20);

    expect(User.find).toHaveBeenCalledTimes(1);
    expect(mockQuery.limit).toHaveBeenCalledWith(500);
    expect(User.deleteMany).toHaveBeenCalledTimes(1);
    expect(Settings.deleteMany).toHaveBeenCalledTimes(1);
    expect(Session.deleteMany).toHaveBeenCalledTimes(1);
    expect(Otp.deleteMany).toHaveBeenCalledTimes(1);
    expect(Notification.deleteMany).toHaveBeenCalledTimes(1);
    expect(mediaQueue.add).toHaveBeenCalled();
    expect(result).toEqual({ purgedCount: 50, backlogRemains: false });
  });

  it("should drain multiple batches until batch size is partial", async () => {
    const batch1 = generateMockUsers(500, 0);
    const batch2 = generateMockUsers(500, 500);
    const batch3 = generateMockUsers(200, 1000);

    const mockQuery1 = { select: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(batch1) };
    const mockQuery2 = { select: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(batch2) };
    const mockQuery3 = { select: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(batch3) };

    User.find
      .mockReturnValueOnce(mockQuery1)
      .mockReturnValueOnce(mockQuery2)
      .mockReturnValueOnce(mockQuery3);

    const result = await processUnverifiedZombieAccounts(500, 20);

    expect(User.find).toHaveBeenCalledTimes(3);
    expect(User.deleteMany).toHaveBeenCalledTimes(3);
    expect(result).toEqual({ purgedCount: 1200, backlogRemains: false });
  });

  it("should halt at maxIterations and report backlogRemains = true when backlog is not exhausted", async () => {
    const batch1 = generateMockUsers(100, 0);
    const batch2 = generateMockUsers(100, 100);

    const mockQuery1 = { select: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(batch1) };
    const mockQuery2 = { select: jest.fn().mockReturnThis(), limit: jest.fn().mockReturnThis(), lean: jest.fn().mockResolvedValue(batch2) };

    User.find
      .mockReturnValueOnce(mockQuery1)
      .mockReturnValueOnce(mockQuery2);

    // Call with batchSize = 100 and maxIterations = 2
    const result = await processUnverifiedZombieAccounts(100, 2);

    expect(User.find).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ purgedCount: 200, backlogRemains: true });
  });

  it("should safely handle errors and rethrow without unhandled rejections", async () => {
    User.find.mockImplementation(() => {
      throw new Error("MongoDB Connection Dropped");
    });

    await expect(processUnverifiedZombieAccounts(500, 20)).rejects.toThrow("MongoDB Connection Dropped");
  });
});
