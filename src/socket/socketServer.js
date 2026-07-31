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
const logger = require("../config/loggerConfig");

let io;

const initializeSocketServer = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: envConfig.clientUrl || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
    pingTimeout: 60000, // Wait 60s before considering a dead connection closed
    // ==========================================
    // 🔥 TEACHER FIX #1: PRODUCTION TRANSPORTS
    // Restricted strictly to WebSockets to minimize attack surface
    // ==========================================
    transports: ["websocket"],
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
    logger.info(`⚡ Socket Connected: ${socket.id} (User: ${socket.user.userId})`);

    // ==========================================
    // 🔥 TEACHER FIX #3b: GLOBAL SOCKET ERROR HANDLER
    // Catch specific socket stream errors safely
    // ==========================================
    socket.on("error", (error) => {
      logger.error(`❌ Socket Error [ID: ${socket.id}, User: ${socket.user?.userId}]: ${error.message}`);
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
    
    // Handle Disconnects safely
    socket.on("disconnect", () => {
      // ==========================================
      // 🔥 TEACHER FIX: Floating Promise caught here too!
      // ==========================================
      disconnectHandler.handleDisconnect(io, socket).catch((err) => {
        logger.error(`❌ Disconnect handler error: ${err.message}`);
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