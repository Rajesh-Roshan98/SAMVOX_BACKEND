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

// Route Imports
const healthRoutes = require("./routes/healthRoutes");
// 🔥 NEW: Node automatically finds the index.js file inside the routes folder!
const apiRoutes = require("./routes"); 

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

// 4. API Routes (The Master Hub)
// 🔥 This ONE line now handles Profile, Auth, Chat, Users, and Groups via index.js!
app.use("/api", apiRoutes);

// 5. Health Check Route (Kept separate so load balancers can hit it directly)
app.use("/health", healthRoutes);

// 6. Global Error Handler (Must be the last middleware)
app.use(errorHandler);

module.exports = app;