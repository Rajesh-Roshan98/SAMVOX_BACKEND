const { Server } = require("socket.io");
const envConfig = require("../config/envConfig");
const socketAuthMiddleware = require("./middleware/socketAuthMiddleware");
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
    transports: ["websocket", "polling"],
  });

  // 1. Attach Authentication Middleware
  io.use(socketAuthMiddleware);

  // 2. Listen for Connections
  io.on("connection", (socket) => {
    logger.info(`⚡ Socket Connected: ${socket.id} (User: ${socket.user.userId})`);

    // Bootstrap user presence and rooms
    connectionHandler.handleConnection(io, socket);

    // Attach Event Handlers
    typingHandler(io, socket);
    seenHandler(io, socket);
    messageHandler(io, socket);
    groupHandler(io, socket);
    
    // Handle Disconnects safely
    socket.on("disconnect", () => {
      disconnectHandler.handleDisconnect(io, socket);
    });
  });

  return io;
};

const getIo = () => {
  if (!io) throw new Error("Socket.io has not been initialized!");
  return io;
};

module.exports = { initializeSocketServer, getIo };