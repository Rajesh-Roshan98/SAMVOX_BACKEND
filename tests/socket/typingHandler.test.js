const typingHandler = require("../../src/socket/handlers/typingHandler");
const messageHandler = require("../../src/socket/handlers/messageHandler");
const CacheService = require("../../src/services/cacheService");
const { SOCKET_EVENTS } = require("../../src/constants");

// Mock CacheService
jest.mock("../../src/services/cacheService", () => ({
  checkSocketSeenLimit: jest.fn(),
  setTypingThrottleLock: jest.fn(),
}));

describe("SOCK-01: Typing Handler Authorization & Single Authority Verification", () => {
  let mockIo;
  let mockSocket;
  let registeredMessageEvents;
  let registeredTypingEvents;

  beforeEach(() => {
    jest.clearAllMocks();

    registeredMessageEvents = {};
    registeredTypingEvents = {};

    mockIo = {
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    };

    mockSocket = {
      id: "socket-123",
      user: {
        userId: "user-456",
      },
      rooms: new Set(["socket-123", "room-789"]),
      on: jest.fn((event, handler) => {
        // Collect registered handlers
        registeredTypingEvents[event] = handler;
      }),
      to: jest.fn().mockReturnValue({
        emit: jest.fn(),
      }),
    };
  });

  describe("1. Listener Authority Verification (messageHandler vs typingHandler)", () => {
    it("should NOT register any typing listeners in messageHandler", () => {
      const msgSocket = {
        id: "socket-msg-test",
        user: { userId: "user-456" },
        on: jest.fn((event, handler) => {
          registeredMessageEvents[event] = handler;
        }),
      };

      messageHandler(mockIo, msgSocket);

      // Verify messageHandler does NOT listen to TYPING_START or TYPING_STOP
      expect(registeredMessageEvents[SOCKET_EVENTS.TYPING_START]).toBeUndefined();
      expect(registeredMessageEvents[SOCKET_EVENTS.TYPING_STOP]).toBeUndefined();
      expect(registeredMessageEvents["undefined"]).toBeUndefined();

      // Verify messageHandler only listens to its expected message events
      expect(typeof registeredMessageEvents[SOCKET_EVENTS.MESSAGE_DELIVERED]).toBe("function");
      expect(typeof registeredMessageEvents[SOCKET_EVENTS.MESSAGE_SEND]).toBe("function");
    });

    it("should register TYPING_START and TYPING_STOP in typingHandler", () => {
      typingHandler(mockIo, mockSocket);

      expect(typeof registeredTypingEvents[SOCKET_EVENTS.TYPING_START]).toBe("function");
      expect(typeof registeredTypingEvents[SOCKET_EVENTS.TYPING_STOP]).toBe("function");
      expect(registeredTypingEvents["undefined"]).toBeUndefined();
    });
  });

  describe("2. typingHandler Execution & Rate Limiting", () => {
    beforeEach(() => {
      typingHandler(mockIo, mockSocket);
    });

    it("should drop TYPING_START if user spam limit is exceeded", async () => {
      CacheService.checkSocketSeenLimit.mockResolvedValueOnce(false);

      const targetRoomEmit = jest.fn();
      mockSocket.to.mockReturnValue({ emit: targetRoomEmit });

      const onTypingStart = registeredTypingEvents[SOCKET_EVENTS.TYPING_START];
      await onTypingStart({ targetId: "room-789" });

      expect(CacheService.checkSocketSeenLimit).toHaveBeenCalledWith("user-456");
      expect(CacheService.setTypingThrottleLock).not.toHaveBeenCalled();
      expect(mockSocket.to).not.toHaveBeenCalled();
      expect(targetRoomEmit).not.toHaveBeenCalled();
    });

    it("should drop TYPING_START if within 5-second throttle window (duplicate keystrokes)", async () => {
      CacheService.checkSocketSeenLimit.mockResolvedValueOnce(true);
      CacheService.setTypingThrottleLock.mockResolvedValueOnce(false); // Throttle locked

      const targetRoomEmit = jest.fn();
      mockSocket.to.mockReturnValue({ emit: targetRoomEmit });

      const onTypingStart = registeredTypingEvents[SOCKET_EVENTS.TYPING_START];
      await onTypingStart({ targetId: "room-789" });

      expect(CacheService.checkSocketSeenLimit).toHaveBeenCalledWith("user-456");
      expect(CacheService.setTypingThrottleLock).toHaveBeenCalledWith("user-456", "room-789");
      expect(mockSocket.to).not.toHaveBeenCalled();
      expect(targetRoomEmit).not.toHaveBeenCalled();
    });

    it("should broadcast TYPING_START when rate limit passes and is a new typing session", async () => {
      CacheService.checkSocketSeenLimit.mockResolvedValueOnce(true);
      CacheService.setTypingThrottleLock.mockResolvedValueOnce(true); // New session!

      const targetRoomEmit = jest.fn();
      mockSocket.to.mockReturnValue({ emit: targetRoomEmit });

      const onTypingStart = registeredTypingEvents[SOCKET_EVENTS.TYPING_START];
      await onTypingStart({ targetId: "room-789" });

      expect(CacheService.checkSocketSeenLimit).toHaveBeenCalledWith("user-456");
      expect(CacheService.setTypingThrottleLock).toHaveBeenCalledWith("user-456", "room-789");
      expect(mockSocket.to).toHaveBeenCalledWith("room-789");
      expect(targetRoomEmit).toHaveBeenCalledWith(SOCKET_EVENTS.TYPING_START, {
        userId: "user-456",
        targetId: "room-789",
      });
    });

    it("should safely drop malformed payload without targetId", async () => {
      const targetRoomEmit = jest.fn();
      mockSocket.to.mockReturnValue({ emit: targetRoomEmit });

      const onTypingStart = registeredTypingEvents[SOCKET_EVENTS.TYPING_START];
      await onTypingStart({});

      expect(CacheService.checkSocketSeenLimit).not.toHaveBeenCalled();
      expect(mockSocket.to).not.toHaveBeenCalled();
    });

    it("should broadcast TYPING_STOP directly without duplicate emissions", async () => {
      const targetRoomEmit = jest.fn();
      mockSocket.to.mockReturnValue({ emit: targetRoomEmit });

      const onTypingStop = registeredTypingEvents[SOCKET_EVENTS.TYPING_STOP];
      await onTypingStop({ targetId: "room-789" });

      expect(mockSocket.to).toHaveBeenCalledWith("room-789");
      expect(targetRoomEmit).toHaveBeenCalledWith(SOCKET_EVENTS.TYPING_STOP, {
        userId: "user-456",
        targetId: "room-789",
      });
    });

    it("should block TYPING_START when socket has not joined the target room (BOLA guard)", async () => {
      const targetRoomEmit = jest.fn();
      mockSocket.to.mockReturnValue({ emit: targetRoomEmit });

      const onTypingStart = registeredTypingEvents[SOCKET_EVENTS.TYPING_START];
      await onTypingStart({ targetId: "unauthorized-room" });

      expect(CacheService.checkSocketSeenLimit).not.toHaveBeenCalled();
      expect(mockSocket.to).not.toHaveBeenCalled();
      expect(targetRoomEmit).not.toHaveBeenCalled();
    });

    it("should block TYPING_STOP when socket has not joined the target room (BOLA guard)", async () => {
      const targetRoomEmit = jest.fn();
      mockSocket.to.mockReturnValue({ emit: targetRoomEmit });

      const onTypingStop = registeredTypingEvents[SOCKET_EVENTS.TYPING_STOP];
      await onTypingStop({ targetId: "unauthorized-room" });

      expect(mockSocket.to).not.toHaveBeenCalled();
      expect(targetRoomEmit).not.toHaveBeenCalled();
    });
  });
});
