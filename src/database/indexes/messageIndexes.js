/**
 * Message Collection Indexes
 * Optimizes loading chat history and searching past messages.
 */
const setupMessageIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("messages");

  console.log("⏳ Building Message indexes...");

  // ==========================================
  // EXISTING LOGIC (DO NOT TOUCH)
  // ==========================================
  // Compound Index: The most critical index for a chat app.
  // Quickly finds messages for a specific chat and orders them by time.
  // 🔥 Updated 'chat' to 'targetId' to match your dynamic Chat/Group routing!
  await collection.createIndex({ targetId: 1, createdAt: -1 });
  
  // Lookup for messages sent by a specific user (useful for data deletion/GDPR)
  await collection.createIndex({ sender: 1 });
  
  // Text Search index for the "Search in Conversation" feature
  await collection.createIndex({ content: "text" });

  // ==========================================
  // 🔥 NEW: Message Module Upgrades (Phases 1-3)
  // ==========================================

  // Global Time Index (Requested by the teacher's spec)
  // Optimizes queries that filter or sort globally by time rather than by chat
  await collection.createIndex({ createdAt: -1 });

  // Sender + Time Compound Index
  // Extremely useful for the frontend UI when a user clicks "View Media sent by this user"
  await collection.createIndex({ sender: 1, createdAt: -1 });

  // Phase 3: The Cron Job Optimizer!
  // Since you have a Cron Job running daily to delete disappearing messages,
  // this index ensures that database scan takes milliseconds instead of seconds.
  await collection.createIndex({ isDisappearing: 1, expiresAt: 1 });

  console.log("✅ Message indexes built.");
};

module.exports = setupMessageIndexes;