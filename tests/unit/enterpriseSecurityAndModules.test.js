/**
 * Enterprise Security, IDOR/BOLA, Privacy, & Cross-Module Requirements Suite
 * Tests intended production behavior — failures here indicate genuine application defects.
 */

const mongoose = require("mongoose");
const ChatService = require("../../src/services/chatService");
const ChatRepository = require("../../src/repositories/chatRepository");
const MessageService = require("../../src/services/messageService");
const MessageRepository = require("../../src/repositories/messageRepository");
const GroupService = require("../../src/services/groupService");
const GroupRepository = require("../../src/repositories/groupRepository");
const ProfileService = require("../../src/services/profileService");
const ProfileRepository = require("../../src/repositories/profileRepository");
const SettingsRepository = require("../../src/repositories/settingsRepository");
const UserRepository = require("../../src/repositories/userRepository");
const SessionRepository = require("../../src/repositories/sessionRepository");
const CacheService = require("../../src/services/cacheService");
const TokenService = require("../../src/services/tokenService");
const authMiddleware = require("../../src/middleware/authMiddleware");
const CsrfSecurity = require("../../src/security/csrf");
const SocketRegistry = require("../../src/socket/socketRegistry");
const messageValidation = require("../../src/validations/messageValidation");
const MessageDTO = require("../../src/dto/message.dto");
const { ROLES } = require("../../src/constants");

jest.mock("../../src/repositories/chatRepository");
jest.mock("../../src/repositories/messageRepository");
jest.mock("../../src/repositories/groupRepository");
jest.mock("../../src/repositories/profileRepository");
jest.mock("../../src/repositories/settingsRepository");
jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/sessionRepository");
jest.mock("../../src/services/cacheService", () => ({
  getChatListCache: jest.fn().mockResolvedValue(null),
  setChatListCache: jest.fn().mockResolvedValue(true),
  invalidateChatListCache: jest.fn().mockResolvedValue(true),
  getChatDetailCache: jest.fn().mockResolvedValue(null),
  setChatDetailCache: jest.fn().mockResolvedValue(true),
  invalidateChatDetailCache: jest.fn().mockResolvedValue(true),
  clearChatCacheO1: jest.fn().mockResolvedValue(true),
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(true),
  isTokenBlacklisted: jest.fn().mockResolvedValue(false),
  invalidateGroupDetailsCache: jest.fn().mockResolvedValue(true),
  invalidateGroupMembersCache: jest.fn().mockResolvedValue(true),
}));
jest.mock("../../src/cache/redisClient", () => ({
  redisClient: { isReady: false },
}));
jest.mock("../../src/events/eventBus", () => ({
  emit: jest.fn(),
  on: jest.fn(),
  onUnique: jest.fn(),
}));
jest.mock("../../src/services/notificationService", () => ({
  triggerGroupNotification: jest.fn().mockResolvedValue(true),
}));

describe("Enterprise Security, IDOR/BOLA & Business Logic Verification", () => {
  const userA = new mongoose.Types.ObjectId().toString();
  const userB = new mongoose.Types.ObjectId().toString();
  const outsider = new mongoose.Types.ObjectId().toString();
  const chatId = new mongoose.Types.ObjectId().toString();
  const groupId = new mongoose.Types.ObjectId().toString();
  const messageId = new mongoose.Types.ObjectId().toString();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("1. Chat & Message IDOR / BOLA Enforcement", () => {
    it("blocks non-participants from mutating chat flags (pin/mute/archive/delete)", async () => {
      ChatRepository.findChatById.mockResolvedValue({
        _id: chatId,
        participants: [{ userId: userA }, { userId: userB }],
      });

      await expect(ChatService.pinChat(chatId, outsider)).rejects.toThrow();
      await expect(ChatService.muteChat(chatId, outsider)).rejects.toThrow();
      await expect(ChatService.archiveChat(chatId, outsider)).rejects.toThrow();
      await expect(ChatService.deleteChatForUser(chatId, outsider)).rejects.toThrow();
    });

    it("blocks non-participants from reacting to, removing reaction from, or starring a message", async () => {
      const privateMsg = {
        _id: messageId,
        targetId: chatId,
        targetModel: "Chat",
        sender: userA,
        content: "Secret",
        deletedForEveryone: false,
      };
      MessageRepository.getMessageById.mockResolvedValue(privateMsg);
      ChatRepository.findChatById.mockResolvedValue({
        _id: chatId,
        participants: [{ userId: userA }, { userId: userB }],
      });

      await expect(MessageService.reactToMessage(messageId, "👍", outsider)).rejects.toThrow();
      await expect(MessageService.removeReaction(messageId, "👍", outsider)).rejects.toThrow();
      await expect(MessageService.starMessage(messageId, outsider, true)).rejects.toThrow();
    });

    it("prevents global message search across all users when targetId/targetModel is omitted", async () => {
      MessageRepository.searchMessages.mockResolvedValue([]);
      MessageRepository.countSearchMessages.mockResolvedValue(0);

      await expect(
        MessageService.searchMessages("password", null, null, { _id: outsider })
      ).rejects.toThrow();
    });
  });

  describe("2. Message Lifecycle & Poll Contract", () => {
    it("blocks editing or reacting to a message with deletedForEveryone=true", async () => {
      MessageRepository.getMessageById.mockResolvedValue({
        _id: messageId,
        targetId: chatId,
        targetModel: "Chat",
        sender: { _id: userA },
        deletedForEveryone: true,
      });
      ChatRepository.findChatById.mockResolvedValue({
        _id: chatId,
        participants: [{ userId: userA }, { userId: userB }],
      });

      await expect(
        MessageService.editMessage(messageId, "Edited", { _id: userA })
      ).rejects.toThrow();
    });

    it("aligns validated poll payload with Message schema options ([{ option, votes }])", () => {
      const payload = {
        targetId: chatId,
        targetModel: "Chat",
        type: "poll",
        poll: { question: "Lunch?", options: ["Pizza", "Tacos"] },
      };
      const { error } = messageValidation.sendMessageSchema.validate(payload);
      expect(error).toBeUndefined();

      const dto = MessageDTO.toSendMessage(payload, userA);
      // Mongoose Message.js defines poll.options as [{ option: String, votes: [ObjectId] }]
      expect(typeof dto.poll.options[0]).toBe("object");
      expect(dto.poll.options[0]).toHaveProperty("option", "Pizza");
    });
  });

  describe("3. Group Authorization & Ownership Transfer", () => {
    it("blocks non-members from reading private group stats and searching members", async () => {
      GroupRepository.findById.mockResolvedValue({
        _id: groupId,
        isPublic: false,
        isDeleted: false,
        creator: userA,
        admins: [userA],
        members: [{ user: userA, role: ROLES.GROUP.CREATOR }],
      });

      await expect(GroupService.getGroupStats(groupId, outsider)).rejects.toThrow();
      await expect(GroupService.searchMembers(groupId, "a", 1, 10, outsider)).rejects.toThrow();
    });

    it("updates members.$.role when transferring group ownership", async () => {
      const mockGroup = {
        _id: groupId,
        creator: userA,
        admins: [userA],
        members: [
          { user: userA, role: ROLES.GROUP.CREATOR },
          { user: userB, role: ROLES.GROUP.MEMBER },
        ],
      };
      GroupRepository.findById.mockResolvedValue(mockGroup);
      GroupRepository.promoteAdmin.mockResolvedValue(mockGroup);
      GroupRepository.transferOwnership.mockResolvedValue({ ...mockGroup, creator: userB });

      await GroupService.transferOwnership(groupId, userA, userB);

      // Should update member roles in addition to group.creator
      expect(GroupRepository.updateMemberRole).toHaveBeenCalledWith(
        groupId,
        userB,
        ROLES.GROUP.CREATOR
      );
    });
  });

  describe("4. Profile Privacy Enforcement", () => {
    it("redacts avatar and bio on getUserProfile (by username) when visibility is nobody", async () => {
      ProfileRepository.getProfileByUsername.mockResolvedValue({
        _id: userA,
        username: "samvox",
        name: "Sam Vox",
        avatar: "https://cdn.example.com/avatar.jpg",
        bio: "Private bio",
      });
      SettingsRepository.findByUserId.mockResolvedValue({
        privacy: {
          profilePhotoVisibility: "nobody",
          bioVisibility: "nobody",
        },
      });

      const profile = await ProfileService.getUserProfile("samvox");
      expect(profile.avatar).toBe("");
      expect(profile.bio).toBe("");
    });
  });

  describe("5. SocketRegistry ObjectId vs String Key Consistency", () => {
    it("treats ObjectId and string userId identically across addSocket, isUserOnline, and disconnectAll", () => {
      const oid = new mongoose.Types.ObjectId();
      const mockIo = { to: jest.fn().mockReturnThis(), emit: jest.fn(), sockets: { sockets: new Map() } };

      SocketRegistry.addSocket(oid, {
        id: "sock-1",
        deviceId: "dev-1",
        emit: jest.fn(),
        disconnect: jest.fn(),
      });
      expect(SocketRegistry.isUserOnline(oid.toString())).toBe(true);
      expect(SocketRegistry.getSockets(oid.toString())).toContain("sock-1");

      SocketRegistry.disconnectAll(oid, mockIo);
      expect(SocketRegistry.isUserOnline(oid.toString())).toBe(false);
    });
  });

  describe("6. AuthMiddleware & CsrfSecurity Edge Cases", () => {
    it("rejects revoked session and x-device-id spoofing in authMiddleware", async () => {
      const origReadyState = mongoose.connection.readyState;
      Object.defineProperty(mongoose.connection, "readyState", { value: 1, configurable: true });
      try {
        const { accessToken: token } = TokenService.generateAuthTokens(
          { _id: userA, role: "user" },
          "dev-1"
        );
        SessionRepository.findCurrentSession.mockResolvedValue(null);
        UserRepository.findById.mockResolvedValue({ _id: userA, isActive: true });

        const req = {
          headers: { authorization: `Bearer ${token}`, "x-device-id": "dev-1" },
        };
        const res = {
          status: jest.fn().mockReturnThis(),
          json: jest.fn().mockReturnThis(),
        };
        const next = jest.fn();
        await authMiddleware(req, res, next);
        expect(res.status).toHaveBeenCalledWith(401);
      } finally {
        Object.defineProperty(mongoose.connection, "readyState", { value: origReadyState, configurable: true });
      }
    });

    it("rejects state-changing requests with tampered CSRF token or mismatched Origin", () => {
      const req = {
        method: "POST",
        path: "/api/v1/messages",
        headers: {
          origin: "https://evil.example.com",
          "x-csrf-token": "tampered.token",
        },
        cookies: { "XSRF-TOKEN": "tampered.token" },
      };
      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis(),
      };
      const next = jest.fn();
      CsrfSecurity.verifyCsrf(req, res, next);
      expect(res.status).toHaveBeenCalledWith(403);
    });
  });
});
