const http = require("http");
const { io: Client } = require("socket.io-client");
const mongoose = require("mongoose");
const { initializeSocketServer } = require("../../src/socket/socketServer");
const SocketRegistry = require("../../src/socket/socketRegistry");
const TokenService = require("../../src/services/tokenService");
const UserRepository = require("../../src/repositories/userRepository");
const SessionRepository = require("../../src/repositories/sessionRepository");
const ChatRepository = require("../../src/repositories/chatRepository");
const GroupRepository = require("../../src/repositories/groupRepository");
const CacheService = require("../../src/services/cacheService");
const UserService = require("../../src/services/userService");
const { SOCKET_EVENTS, ROLES } = require("../../src/constants");

// Mock dependencies to isolate test from live MongoDB and Redis
jest.mock("../../src/repositories/userRepository");
jest.mock("../../src/repositories/sessionRepository");
jest.mock("../../src/repositories/chatRepository");
jest.mock("../../src/repositories/groupRepository");
jest.mock("../../src/services/cacheService");
jest.mock("../../src/services/userService");

describe("INT-SOCKET: Live WebSocket Client-Server Real-Time Integration Tests", () => {
  let httpServer;
  let ioServer;
  let serverPort;
  let serverUrl;

  const userAId = new mongoose.Types.ObjectId().toString();
  const userBId = new mongoose.Types.ObjectId().toString();
  const chatId = new mongoose.Types.ObjectId().toString();

  const userA = {
    _id: userAId,
    name: "User Alpha",
    email: "alpha@example.com",
    role: "user",
    isActive: true,
    isDeleted: false,
    deletionScheduledAt: null,
  };

  const userB = {
    _id: userBId,
    name: "User Beta",
    email: "beta@example.com",
    role: "user",
    isActive: true,
    isDeleted: false,
    deletionScheduledAt: null,
  };

  const sessionA = {
    _id: new mongoose.Types.ObjectId().toString(),
    userId: userAId,
    deviceId: "device-alpha-1",
    isValid: true,
    isRevoked: false,
  };

  const sessionB = {
    _id: new mongoose.Types.ObjectId().toString(),
    userId: userBId,
    deviceId: "device-beta-1",
    isValid: true,
    isRevoked: false,
  };

  let tokenA;
  let tokenB;

  beforeAll((done) => {
    // 1. Generate valid JWT tokens for User A & User B
    const tokensA = TokenService.generateAuthTokens(userA, "device-alpha-1");
    tokenA = tokensA.accessToken;

    const tokensB = TokenService.generateAuthTokens(userB, "device-beta-1");
    tokenB = tokensB.accessToken;

    // 2. Spin up real in-memory HTTP server on ephemeral port 0
    httpServer = http.createServer();
    ioServer = initializeSocketServer(httpServer);

    httpServer.listen(0, () => {
      serverPort = httpServer.address().port;
      serverUrl = `http://localhost:${serverPort}`;
      done();
    });
  });

  afterAll((done) => {
    if (ioServer) {
      ioServer.close(done);
    } else if (httpServer && httpServer.listening) {
      httpServer.close(done);
    } else {
      done();
    }
  });

  beforeEach(() => {
    jest.clearAllMocks();

    // Default mock behaviors
    GroupRepository.getUserGroups.mockResolvedValue([]);

    // Default mock behaviors
    CacheService.isTokenBlacklisted.mockResolvedValue(false);
    CacheService.checkSocketConnectionLimit.mockResolvedValue(true);
    CacheService.checkSocketTypingLimit.mockResolvedValue(true);
    CacheService.checkSocketSeenLimit.mockResolvedValue(true);
    CacheService.checkSocketMessageLimit.mockResolvedValue(true);
    CacheService.setTypingThrottleLock.mockResolvedValue(true);
    UserService.updatePresence.mockResolvedValue(true);

    UserRepository.findById.mockImplementation(async (id) => {
      if (id.toString() === userAId) return userA;
      if (id.toString() === userBId) return userB;
      return null;
    });

    SessionRepository.findCurrentSession.mockImplementation(async (userId, deviceId) => {
      if (userId.toString() === userAId && deviceId === "device-alpha-1") return sessionA;
      if (userId.toString() === userBId && deviceId === "device-beta-1") return sessionB;
      return null;
    });

    ChatRepository.findChatById.mockResolvedValue({
      _id: chatId,
      participants: [
        { userId: userAId, role: ROLES.GROUP.MEMBER },
        { userId: userBId, role: ROLES.GROUP.MEMBER },
      ],
    });
  });

  describe("1. Socket Handshake Authentication & Security", () => {
    it("should reject connection when auth token is missing", (done) => {
      const client = Client(serverUrl, {
        transports: ["websocket"],
        auth: {}, // Missing token
        reconnection: false,
      });

      client.on("connect_error", (err) => {
        expect(err.message).toBeDefined();
        client.disconnect();
        done();
      });

      client.on("connect", () => {
        client.disconnect();
        done(new Error("Socket connected unexpectedly without auth token"));
      });
    });

    it("should reject connection when token is invalid or malformed", (done) => {
      const client = Client(serverUrl, {
        transports: ["websocket"],
        auth: { token: "invalid.jwt.token" },
        reconnection: false,
      });

      client.on("connect_error", (err) => {
        expect(err.message).toBeDefined();
        client.disconnect();
        done();
      });

      client.on("connect", () => {
        client.disconnect();
        done(new Error("Socket connected unexpectedly with invalid token"));
      });
    });

    it("should reject connection when token is blacklisted in Redis", (done) => {
      CacheService.isTokenBlacklisted.mockResolvedValue(true);

      const client = Client(serverUrl, {
        transports: ["websocket"],
        auth: { token: tokenA },
        reconnection: false,
      });

      client.on("connect_error", (err) => {
        expect(err.message).toBeDefined();
        client.disconnect();
        done();
      });

      client.on("connect", () => {
        client.disconnect();
        done(new Error("Socket connected unexpectedly with blacklisted token"));
      });
    });

    it("should successfully authenticate and connect with a valid Bearer token", (done) => {
      const client = Client(serverUrl, {
        transports: ["websocket"],
        auth: { token: tokenA },
        reconnection: false,
      });

      client.on("connect", () => {
        expect(client.id).toBeDefined();
        expect(SocketRegistry.isUserOnline(userAId)).toBe(true);
        client.disconnect();
        done();
      });

      client.on("connect_error", (err) => {
        done(err);
      });
    });
  });

  describe("2. Real-Time Chat Room Broadcast & Typing Indicators", () => {
    let clientA;
    let clientB;

    beforeEach((done) => {
      // Connect both clients before each test in this block
      clientA = Client(serverUrl, {
        transports: ["websocket"],
        auth: { token: tokenA },
        reconnection: false,
      });

      clientB = Client(serverUrl, {
        transports: ["websocket"],
        auth: { token: tokenB },
        reconnection: false,
      });

      let connectedCount = 0;
      const onConnected = () => {
        connectedCount++;
        if (connectedCount === 2) {
          // Both clients join the shared chat container
          clientA.emit(SOCKET_EVENTS.JOIN_ACTIVE_CHATS, [chatId]);
          clientB.emit(SOCKET_EVENTS.JOIN_ACTIVE_CHATS, [chatId]);
          setTimeout(done, 100); // Allow server room join to complete
        }
      };

      clientA.on("connect", onConnected);
      clientB.on("connect", onConnected);
    });

    afterEach(() => {
      if (clientA && clientA.connected) clientA.disconnect();
      if (clientB && clientB.connected) clientB.disconnect();
    });

    it("should broadcast typing:start from Client A to Client B in the same chat room", (done) => {
      clientB.on(SOCKET_EVENTS.TYPING_START, (payload) => {
        expect(payload.userId).toBe(userAId);
        expect(payload.targetId).toBe(chatId);
        done();
      });

      clientA.emit(SOCKET_EVENTS.TYPING_START, {
        targetId: chatId,
      });
    });

    it("should broadcast typing:stop from Client A to Client B in the same chat room", (done) => {
      clientB.on(SOCKET_EVENTS.TYPING_STOP, (payload) => {
        expect(payload.userId).toBe(userAId);
        expect(payload.targetId).toBe(chatId);
        done();
      });

      clientA.emit(SOCKET_EVENTS.TYPING_STOP, {
        targetId: chatId,
      });
    });
  });

  describe("3. Direct Real-Time Event Delivery to Personal User Room", () => {
    let clientB;

    beforeEach((done) => {
      clientB = Client(serverUrl, {
        transports: ["websocket"],
        auth: { token: tokenB },
        reconnection: false,
      });

      clientB.on("connect", done);
    });

    afterEach(() => {
      if (clientB && clientB.connected) clientB.disconnect();
    });

    it("should receive notification emitted to user-specific room", (done) => {
      const mockNotification = {
        _id: "notif-123",
        title: "New Message",
        body: "Hello from User A",
        unreadCount: 1,
      };

      clientB.on(SOCKET_EVENTS.NOTIFICATION_NEW, (payload) => {
        expect(payload._id).toBe("notif-123");
        expect(payload.title).toBe("New Message");
        done();
      });

      // Server emits directly to User B's personal room
      ioServer.to(`user_${userBId}`).emit(SOCKET_EVENTS.NOTIFICATION_NEW, mockNotification);
    });
  });

  describe("4. Graceful Disconnection & Presence Teardown", () => {
    it("should unregister user socket from SocketRegistry when client disconnects", (done) => {
      const client = Client(serverUrl, {
        transports: ["websocket"],
        auth: { token: tokenA },
        reconnection: false,
      });

      client.on("connect", () => {
        expect(SocketRegistry.isUserOnline(userAId)).toBe(true);

        client.disconnect();

        // Give the server time to process disconnect event
        setTimeout(() => {
          expect(SocketRegistry.isUserOnline(userAId)).toBe(false);
          expect(UserService.updatePresence).toHaveBeenCalledWith(
            userAId,
            expect.objectContaining({ isOnline: false })
          );
          done();
        }, 150);
      });
    });
  });
});
