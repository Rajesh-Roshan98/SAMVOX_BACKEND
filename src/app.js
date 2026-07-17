const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");

// Config Imports
const corsOptions = require("./config/corsConfig"); 

// Middleware Imports
const requestContext = require("./middleware/requestContextMiddleware");
const loggerMiddleware = require("./middleware/loggerMiddleware");
const errorHandler = require("./middleware/errorMiddleware");
const { globalLimiter } = require("./middleware/rateLimitMiddleware");

// 🔥 UPDATED: Changed the import name to match our new Factory Function standard
const requireMaintenanceCheck = require("./middleware/maintenanceMiddleware"); 

// Route Imports
const healthRoutes = require("./routes/healthRoutes");
const apiRoutes = require("./routes"); 
// 🔥 NEW: Import your Background Jobs Manager
const initializeJobs = require("./jobs/index");

// 🔥 NEW: Import your Event-Driven Architecture Bootstrap
const initializeEvents = require("./events/index");

const app = express();

// 1. Security & Parsers
app.use(helmet()); // Sets secure HTTP headers
app.use(cors(corsOptions)); 
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(cookieParser());

// 2. Tracing & Logging
app.use(requestContext);
app.use(loggerMiddleware);

// 3. Global Rate Limiter
app.use(globalLimiter);

// 4. Health Check Route 
// Placed at the top so load balancers can ALWAYS hit it, even during maintenance
app.use("/health", healthRoutes);

// 🔥 UPDATED: The Global Master Switch
// Notice the '()' ! Because it is a factory function, we execute it here with no arguments 
// to enforce the "Global Sledgehammer" check before any other API routes are hit.
app.use(requireMaintenanceCheck());

// 5. API Routes (The Master Hub)
// If global maintenance is false, the request safely trickles down to here.
app.use("/api", apiRoutes);

// 6. Global Error Handler (Must be the last middleware)
app.use(errorHandler);

// 🔥 NEW: Fire up the cron timers (This won't block the main thread!)
initializeJobs();

// 🔥 NEW: Turn on all Event Listeners before accepting traffic!
initializeEvents();

module.exports = app;