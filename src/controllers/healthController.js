const os = require("os");
const { getDBStatus } = require("../config/dbConnect"); // 🔥 Single Source of Truth
const { getRedisStatus } = require("../cache/redisClient");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");

// 🔥 Cached at startup so it doesn't query the hardware OS layer on every request
const cachedCpuCount = os.cpus().length;

const checkStatus = asyncHandler(async (req, res) => {
  // 1. Check MongoDB Connection (Decoupled from mongoose internals)
  const dbStatus = getDBStatus() ? "Connected" : "Disconnected";
  
  // 2. Check Redis Connection (Directly using the robust string output)
  const cacheStatus = getRedisStatus();

  // 3. Determine Overall Status (Only DB dictates critical health now)
  const status = dbStatus === "Connected" ? "healthy" : "degraded";

  // 🔥 IMPROVEMENT: Snapshot memory usage once to avoid redundant V8 engine calls
  const memoryUsage = process.memoryUsage();

  // 4. Compile the enhanced system report
  const systemHealth = {
    status,
    version: process.env.npm_package_version || "1.0.0",
    server: "Online",
    environment: process.env.NODE_ENV || "development",
    database: dbStatus,
    cache: cacheStatus,
    socket: global.io ? "Connected" : "Disconnected",
    cloudinary: process.env.CLOUDINARY_CLOUD_NAME ? "Configured" : "Not Configured",
    cpuCount: cachedCpuCount, // 🔥 Using the cached value
    uptimeSeconds: Math.floor(process.uptime()),
    memory: {
      rss: `${Math.round(memoryUsage.rss / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)} MB`
    },
    timestamp: new Date().toISOString()
  };

  // 🔥 IMPROVEMENT: Dynamic Message Generation based on exact infrastructure state
  let message = "All systems operational";
  if (dbStatus !== "Connected") {
    message = "Critical System Degradation: Database Offline";
  } else if (cacheStatus === "Disconnected") {
    message = "System operational with degraded cache";
  } else if (cacheStatus === "Disabled") {
    message = "System operational (Redis disabled)";
  }

  // 5. Critical Failure: Only fail the health check (503) if MongoDB is not fully connected
  if (dbStatus !== "Connected") {
    return res.status(503).json(
      new ApiResponse(503, systemHealth, message)
    );
  }

  // 6. Success Response: Return 200 (even if Redis is degraded or disabled)
  return res.status(200).json(
    new ApiResponse(200, systemHealth, message)
  );
});

module.exports = {
  checkStatus
};