/**
 * Auth, Session, and OTP Collection Indexes
 * Initializes and syncs all database indexes for authentication collections.
 */
const setupAuthIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  
  // Fetch collection references directly matching Mongoose default pluralization
  const sessionsCollection = db.collection("sessions");
  const otpsCollection = db.collection("otps");

  // ==========================================
  // 1. SESSION MODEL INDEXES
  // ==========================================
  // Drop stale legacy `token_1` index if present (Session schema uses `refreshTokenHash`, not `token`)
  try {
    if (typeof sessionsCollection.indexes === "function") {
      const existingIndexes = await sessionsCollection.indexes();
      if (existingIndexes.some((idx) => idx.name === "token_1")) {
        await sessionsCollection.dropIndex("token_1");
      }
    }
  } catch (err) {
    // Ignore if collection or index does not exist yet
  }

  // Fast lookup for finding or clearing OTPs by User ID (Teacher's requirement)
  await otpsCollection.createIndex({ userId: 1 });
  // Fast lookup for active multi-device user sessions
  await sessionsCollection.createIndex({ userId: 1, isRevoked: 1 });
  // Enforce unique session per device ID per user
  await sessionsCollection.createIndex( { userId: 1, deviceId: 1 }, { unique: true } );
  // Fast lookup during refresh token verification
  await sessionsCollection.createIndex({ userId: 1, refreshTokenHash: 1 });
  // Security breach lookup (Instant family token revocation on theft)
  await sessionsCollection.createIndex({ tokenFamily: 1 });

  // ==========================================
  // 2. OTP MODEL INDEXES
  // ==========================================
  // Compound lookup for OTP verification (email + purpose + active status)
  await otpsCollection.createIndex({ email: 1, purpose: 1, isUsed: 1 });

  // Rate-limiting lookup (Finds latest OTP request for cooldown checks)
  await otpsCollection.createIndex({ email: 1, createdAt: -1 });

};

module.exports = setupAuthIndexes;