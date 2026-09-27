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
const CsrfSecurity = require("./security/csrf");
const requireMaintenanceCheck = require("./middleware/maintenanceMiddleware"); 

// Route Imports
const healthRoutes = require("./routes/healthRoutes");
const v1Routes = require("./routes/v1Routes"); 

const app = express();

// 🔥 Enable trust proxy to parse real client IPs behind load balancers/proxies (Render, AWS, Cloudflare)
app.set("trust proxy", 1);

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

// 🔥 UPDATED: The Global Master Switch
// Notice the '()' ! Because it is a factory function, we execute it here with no arguments 
// to enforce the "Global Sledgehammer" check before any other API routes are hit.
app.use(requireMaintenanceCheck());

// 4. Health Check Route 
// Placed at the top so load balancers can ALWAYS hit it, even during maintenance
app.use("/health", healthRoutes);

// 🔥 5. CSRF Bootstrap Endpoint (Public GET - Issues anonymous token on frontend boot)
app.get("/api/v1/csrf-token", (req, res) => {
  const csrfToken = CsrfSecurity.generateCsrfToken(res, "anon");

  res.setHeader("Cache-Control", "no-store");
  return res.status(200).json({
    success: true,
    data: { csrfToken }
  });
});

// 6. CSRF Double-Submit Cookie Protection
// Verifies x-csrf-token header against XSRF-TOKEN cookie on all state-changing API requests
app.use(CsrfSecurity.verifyCsrf);

// 7. API Routes (The Master Hub) - Version 1
app.use("/api/v1", v1Routes);

// 8. Global Error Handler (Must be the last middleware)
app.use(errorHandler);

module.exports = app;