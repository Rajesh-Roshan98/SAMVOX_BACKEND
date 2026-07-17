/**
 * Message Collection Indexes
 * Optimizes loading chat history and searching past messages.
 */
const setupMessageIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("messages");

  console.log("⏳ Building Message indexes...");

  // Compound Index: The most critical index for a chat app.
  // Quickly finds messages for a specific chat and orders them by time.
  // 🔥 Updated 'chat' to 'targetId' to match your dynamic Chat/Group routing!
  await collection.createIndex({ targetId: 1, createdAt: -1 });
  
  // Lookup for messages sent by a specific user (useful for data deletion/GDPR)
  await collection.createIndex({ sender: 1 });
  
  // Text Search index for the "Search in Conversation" feature
  await collection.createIndex({ content: "text" });

  console.log("✅ Message indexes built.");
};

module.exports = setupMessageIndexes;