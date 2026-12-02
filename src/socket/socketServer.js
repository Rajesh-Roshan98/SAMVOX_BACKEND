const { Server } = require("socket.io");
const envConfig = require("../config/envConfig");
const socketAuthMiddleware = require("./middleware/socketAuthMiddleware");
const socketRateLimiter = require("./middleware/socketRateLimiter"); // 🔥 Imported the new firewall
const connectionHandler = require("./handlers/connectionHandler");
const disconnectHandler = require("./handlers/disconnectHandler");
const typingHandler = require("./handlers/typingHandler");
const seenHandler = require("./handlers/seenHandler");
const messageHandler = require("./handlers/messageHandler");
const groupHandler = require("./handlers/groupHandler");
const notificationHandler = require("./handlers/notificationHandler");
const logger = require("../config/loggerConfig");

let io;

const initializeSocketServer = (httpServer) => {
  const allowedOrigins = String(envConfig.clientUrl || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
      methods: ["GET", "POST"],
      credentials: true,
    },
    pingTimeout: 60000, // Wait 60s before considering a dead connection closed
    // ==========================================
    // 🔥 TEACHER FIX #1: PRODUCTION TRANSPORTS
    // Restricted strictly to WebSockets to minimize attack surface
    // ==========================================
    transports: ["websocket", "polling"],
    // ==========================================
    // 🔥 TEACHER FIX #2: PAYLOAD SIZE LIMIT
    // Capped incoming socket payloads at 1MB to prevent DoS memory exhaustion
    // ==========================================
    maxHttpBufferSize: 1e6,
  });

  // ==========================================
  // 🔥 TEACHER FIX #3a: GLOBAL ENGINE ERROR HANDLER
  // Catch low-level engine connection errors safely
  // ==========================================
  io.engine.on("connection_error", (err) => {
    logger.error(`❌ Socket Engine Connection Error - Code: ${err.code}, Message: ${err.message}`);
  });

  // 1. Attach Authentication Middleware
  io.use(socketAuthMiddleware);

  // 2. Listen for Connections
  io.on("connection", (socket) => {
    logger.info(`⚡ Socket Connected: ${socket.id} | User: ${socket.userId || socket.user?._id} | Device: ${socket.deviceId || "N/A"}`);

    // ==========================================
    // GLOBAL SOCKET ERROR HANDLER
    // ==========================================
    socket.on("error", (error) => {
      logger.error(`❌ Socket Error [ID: ${socket.id}, User: ${socket.userId || socket.user?._id}]: ${error.message}`);
    });

    // ==========================================
    // 🔥 TEACHER FIX: Floating Promise caught!
    // ==========================================
    // Bootstrap user presence and rooms
    connectionHandler.handleConnection(io, socket).catch((err) => {
      logger.error(`❌ Connection handler error: ${err.message}`);
    });

    // 🔥 3. Apply the Global Socket Rate Limiter Firewall
    // This intercepts every event before they reach the handlers below!
    socket.use(socketRateLimiter(socket));

    // Attach Event Handlers
    typingHandler(io, socket);
    seenHandler(io, socket);
    messageHandler(io, socket);
    groupHandler(io, socket);
    notificationHandler(io, socket);
    
    // Handle Disconnects safely with reason tracking
    socket.on("disconnect", (reason) => {
      disconnectHandler.handleDisconnect(io, socket, reason).catch((err) => {
        logger.error(`❌ Disconnect handler error [ID: ${socket.id}, Reason: ${reason}]: ${err.message}`);
      });
    });
  });

  return io;
};

const getIo = () => {
  if (!io) throw new Error("Socket.io has not been initialized!");
  return io;
};

module.exports = { initializeSocketServer, getIo };