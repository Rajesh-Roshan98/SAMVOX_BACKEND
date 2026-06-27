const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

// Config Imports
const corsOptions = require("./config/corsConfig"); // 🔥 NEW: Import CORS config

// Middleware Imports
const requestContext = require("./middleware/requestContextMiddleware");
const loggerMiddleware = require("./middleware/loggerMiddleware");
const errorHandler = require("./middleware/errorMiddleware");
const { globalLimiter } = require("./middleware/rateLimitMiddleware");

// Route Imports (Assumes you have created these in a routes/ folder)
const healthRoutes = require("./routes/healthRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const chatRoutes = require("./routes/chatRoutes");
const groupRoutes = require("./routes/groupRoutes");
const profileRoutes = require("./routes/profileRoutes");


const app = express();

// 1. Security & Parsers
app.use(helmet()); // Sets secure HTTP headers
app.use(cors(corsOptions)); // 🔥 UPDATED: Using the cleaner imported config
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// 2. Tracing & Logging
app.use(requestContext);
app.use(loggerMiddleware);

// 3. Global Rate Limiter
app.use(globalLimiter);

// 4. API Routes
app.use("/api/profile", profileRoutes);
// app.use("/api/v1/auth", authRoutes);
// app.use("/api/v1/users", userRoutes);
// app.use("/api/v1/chats", chatRoutes);
// app.use("/api/v1/groups", groupRoutes);

// 5. Health Check Route
app.use("/health", healthRoutes);

// 6. Global Error Handler (Must be the last middleware)
app.use(errorHandler);

module.exports = app;