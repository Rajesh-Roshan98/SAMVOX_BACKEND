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
};

module.exports = socketConfig;