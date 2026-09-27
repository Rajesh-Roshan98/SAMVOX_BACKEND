const mongoose = require("mongoose");
const { connectDB } = require("../../src/config/dbConnect");

// Mock dbConnect
jest.mock("../../src/config/dbConnect", () => ({
  connectDB: jest.fn().mockResolvedValue(true),
  getDBStatus: jest.fn().mockReturnValue(true),
}));

// Mock index setup modules
jest.mock("../../src/database/indexes/userIndexes", () => jest.fn().mockResolvedValue(true));
jest.mock("../../src/database/indexes/authIndexes", () => jest.fn().mockResolvedValue(true));
jest.mock("../../src/database/indexes/chatIndexes", () => jest.fn().mockResolvedValue(true));
jest.mock("../../src/database/indexes/messageIndexes", () => jest.fn().mockResolvedValue(true));
jest.mock("../../src/database/indexes/groupIndexes", () => jest.fn().mockResolvedValue(true));
jest.mock("../../src/database/indexes/settingsIndexes", () => jest.fn().mockResolvedValue(true));
jest.mock("../../src/database/indexes/notificationIndexes", () => jest.fn().mockResolvedValue(true));

// Mock models
const mockUsers = [
  { _id: "507f1f77bcf86cd799439011", name: "User 0", email: "u0@test.com" },
  { _id: "507f1f77bcf86cd799439012", name: "User 1", email: "u1@test.com" },
  { _id: "507f1f77bcf86cd799439013", name: "User 2", email: "u2@test.com" },
  { _id: "507f1f77bcf86cd799439014", name: "User 3", email: "u3@test.com" },
];

jest.mock("../../src/models/User", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  create: jest.fn().mockResolvedValue({ _id: "507f1f77bcf86cd799439010", email: "admin@chat.local" }),
  insertMany: jest.fn().mockImplementation(() => Promise.resolve(mockUsers)),
}));
jest.mock("../../src/models/Session", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
}));
jest.mock("../../src/models/Otp", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
}));
const mockMessages = Array.from({ length: 10 }, (_, i) => ({
  _id: `507f1f77bcf86cd79943904${i}`,
  sender: "507f1f77bcf86cd799439011",
}));

jest.mock("../../src/models/Chat", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  create: jest.fn().mockImplementation(() =>
    Promise.resolve({
      _id: "507f1f77bcf86cd799439020",
      save: jest.fn().mockResolvedValue(true),
    })
  ),
  insertMany: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/models/Message", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  insertMany: jest.fn().mockImplementation(() => Promise.resolve(mockMessages)),
}));
jest.mock("../../src/models/Group", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  create: jest.fn().mockImplementation(() =>
    Promise.resolve({
      _id: "507f1f77bcf86cd799439030",
      save: jest.fn().mockResolvedValue(true),
    })
  ),
  insertMany: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/models/Settings", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  insertMany: jest.fn().mockResolvedValue([]),
}));
jest.mock("../../src/models/Notification", () => ({
  deleteMany: jest.fn().mockResolvedValue({ deletedCount: 0 }),
  insertMany: jest.fn().mockResolvedValue([]),
}));

describe("INT-02: Database Seed Module Integrity & Safety Verification", () => {
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(mongoose.connection, "close").mockResolvedValue(true);
  });

  afterAll(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it("should cleanly require and export seedDatabase without module resolution errors", () => {
    const seedDatabase = require("../../src/database/seed/seedData");
    expect(typeof seedDatabase).toBe("function");
  });

  it("should enforce a strict safety lock and abort if NODE_ENV is production", async () => {
    process.env.NODE_ENV = "production";
    const seedDatabase = require("../../src/database/seed/seedData");

    const result = await seedDatabase();
    expect(result).toBe(false);
    expect(connectDB).not.toHaveBeenCalled();
  });

  it("should connect to DB, sync indexes, and close connection in development mode", async () => {
    process.env.NODE_ENV = "development";
    const seedDatabase = require("../../src/database/seed/seedData");

    // Stub process.exit to prevent test runner from exiting
    const exitSpy = jest.spyOn(process, "exit").mockImplementation((code) => code);

    await seedDatabase();

    expect(connectDB).toHaveBeenCalledTimes(1);
    expect(mongoose.connection.close).toHaveBeenCalledTimes(1);
    expect(exitSpy).toHaveBeenCalledWith(0);

    exitSpy.mockRestore();
  });
});
