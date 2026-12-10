jest.mock("../../src/repositories/userRepository", () => ({
  findById: jest.fn(),
  findByEmail: jest.fn(),
  findByUsername: jest.fn(),
  createUser: jest.fn(),
  isUserBlocked: jest.fn(),
  addContact: jest.fn(),
  removeContact: jest.fn(),
  getContacts: jest.fn(),
  isContact: jest.fn(),
  getSuggestedUsers: jest.fn(),
}));

jest.mock("../../src/repositories/chatRepository", () => ({
  findDirectChat: jest.fn(),
  createChat: jest.fn(),
}));

jest.mock("../../src/repositories/settingsRepository", () => ({
  findByUserId: jest.fn(),
}));

jest.mock("../../src/services/cacheService", () => ({
  invalidateAllUserCaches: jest.fn().mockResolvedValue(true),
  invalidateUserChatListCache: jest.fn().mockResolvedValue(true),
}));

jest.mock("../../src/events/eventBus", () => ({
  emit: jest.fn(),
}));

const UserRepository = require("../../src/repositories/userRepository");
const ChatRepository = require("../../src/repositories/chatRepository");
const SettingsRepository = require("../../src/repositories/settingsRepository");
const CacheService = require("../../src/services/cacheService");
const UserService = require("../../src/services/userService");
const ChatService = require("../../src/services/chatService");
const AuthService = require("../../src/services/authService");
const { ERROR_CODES } = require("../../src/constants");

describe("Private Discovery, Saved Contacts & messageRequests Enforcement", () => {
  const userA = "507f1f77bcf86cd799439011";
  const userB = "507f1f77bcf86cd799439022";

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("prevents adding self or blocked users to contacts, and saves valid contacts", async () => {
    await expect(UserService.addContact(userA, userA)).rejects.toMatchObject({
      errorCode: ERROR_CODES.USER_003,
    });

    UserRepository.findById.mockResolvedValueOnce({ _id: userB, isDeleted: false, isActive: true });
    UserRepository.isUserBlocked.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await expect(UserService.addContact(userA, userB)).rejects.toMatchObject({
      errorCode: ERROR_CODES.USER_005,
    });

    UserRepository.findById.mockResolvedValueOnce({ _id: userB, name: "User B", username: "userb", isDeleted: false, isActive: true });
    UserRepository.isUserBlocked.mockResolvedValue(false);
    UserRepository.addContact.mockResolvedValueOnce({});

    const res = await UserService.addContact(userA, userB);
    expect(res.success).toBe(true);
    expect(UserRepository.addContact).toHaveBeenCalledWith(userA, userB);
    expect(CacheService.invalidateAllUserCaches).toHaveBeenCalledWith(userA);
  });

  it("removes contact and invalidates user caches", async () => {
    UserRepository.removeContact.mockResolvedValueOnce({});
    const res = await UserService.removeContact(userA, userB);
    expect(res.success).toBe(true);
    expect(UserRepository.removeContact).toHaveBeenCalledWith(userA, userB);
    expect(CacheService.invalidateAllUserCaches).toHaveBeenCalledWith(userA);
  });

  it("enforces privacy.messageRequests === 'contacts' when creating a direct chat", async () => {
    UserRepository.findById.mockResolvedValue({ _id: userB, isDeleted: false });
    ChatRepository.findDirectChat.mockResolvedValue(null);
    SettingsRepository.findByUserId.mockResolvedValue({
      privacy: { messageRequests: "contacts" },
    });

    UserRepository.isContact.mockResolvedValueOnce(false);
    await expect(ChatService.createDirectChat(userA, userB)).rejects.toMatchObject({
      errorCode: ERROR_CODES.CHAT_006,
    });

    UserRepository.isContact.mockResolvedValueOnce(true);
    ChatRepository.createChat.mockResolvedValueOnce({
      _id: "507f1f77bcf86cd799439033",
      participants: [{ userId: userA }, { userId: userB }],
    });

    const chat = await ChatService.createDirectChat(userA, userB);
    expect(chat).toBeTruthy();
  });

  it("auto-generates a valid collision-free @username matching ^[a-zA-Z0-9_]{3,30}$", async () => {
    UserRepository.findByUsername
      .mockResolvedValueOnce({ _id: "taken-id" }) // 1st candidate collides
      .mockResolvedValueOnce(null); // 2nd candidate succeeds

    const username = await AuthService._generateUniqueUsername("Audit User A", "papulrajesh150@gmail.com");
    expect(username).toMatch(/^[a-zA-Z0-9_]{3,30}$/);
    expect(UserRepository.findByUsername).toHaveBeenCalledTimes(2);
  });
});
