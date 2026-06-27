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
  
  // Text Search index (Allows fast searching of users by name)
  await collection.createIndex({ 
    username: "text", 
    firstName: "text", 
    lastName: "text" 
  }, {
    weights: { username: 3, firstName: 2, lastName: 1 },
    name: "user_text_search"
  });

  console.log("✅ User indexes built.");
};

module.exports = setupUserIndexes;