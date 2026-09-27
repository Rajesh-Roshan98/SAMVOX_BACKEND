const corsOptions = require("./corsConfig");

// Keeps socket configurations completely separated from the server logic
const socketConfig = {
  cors: {
    origin: corsOptions.origin,
    credentials: true,
    methods: ["GET", "POST"],
  },
  pingTimeout: 60000, // How long to wait before considering a client disconnected
  pingInterval: 25000, // How often to send a ping to keep the connection alive
  transports: ["websocket", "polling"], // Prefer websocket, fallback to polling
  
  // 🔥 SECURITY UPGRADE: Prevent WebSocket Memory Exhaustion (DDoS)
  // Limits socket messages to 1 Megabyte. If a user wants to send a file, 
  // they MUST use your protected /api/v1/uploads routes instead of the socket tunnel!
  maxHttpBufferSize: 1e6 
};

module.exports = socketConfig;