/**
 * User Collection Indexes
 * Optimizes authentication lookups and user searches.
 */
const setupUserIndexes = async (mongoose) => {
  const db = mongoose.connection.db;
  const collection = db.collection("users");

  console.log("⏳ Building User indexes...");
  
  // Exact match lookups (Authentication)
  await collection.createIndex({ email: 1 }, { unique: true });
  await collection.createIndex({ username: 1 }, { unique: true });
  
  // Status lookups (e.g., finding all online users)
  await collection.createIndex({ status: 1 });

  // 🔥 Added soft-delete index (Critical because all your Repositories filter by isDeleted: false)
  await collection.createIndex({ isDeleted: 1 });
  
  // Text Search index (Allows fast searching of users by name)
  await collection.createIndex({ 
    username: "text", 
    name: "text" // 🔥 Replaced firstName and lastName with the new unified 'name' field
  }, {
    weights: { username: 3, name: 2 }, // 🔥 Updated weights to match
    name: "user_text_search"
  });

  console.log("✅ User indexes built.");
};

module.exports = setupUserIndexes;