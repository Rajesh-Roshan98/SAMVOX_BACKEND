require("dotenv").config({ path: "../../.env" });
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const connectWithRetry = require("../../config/dbConnect");

const setupUserIndexes = require("../indexes/userIndexes");
const setupChatIndexes = require("../indexes/chatIndexes");
const setupMessageIndexes = require("../indexes/messageIndexes");

// Note: You will need to create this User model next!
const User = require("../../models/User");

const seedDatabase = async () => {
  try {
    console.log("🌱 Starting Database Seeding Process...");

    // 1. Connect to Database
    await connectWithRetry(3, 2000);

    // 2. Build explicit indexes
    await setupUserIndexes(mongoose);
    await setupChatIndexes(mongoose);
    await setupMessageIndexes(mongoose);

    // 3. Clear existing development data (WARNING: Ensure you don't run this in production!)
    if (process.env.NODE_ENV === "development") {
      console.log("🗑️ Clearing old user data...");
      await User.deleteMany({});

      // 4. Create a default Admin User
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash("Admin@1234", salt);

      const adminUser = await User.create({
        username: "admin_master",
        email: "admin@chat.local",
        password: hashedPassword,
        firstName: "System",
        lastName: "Admin",
        role: "admin",
        status: "online",
        isEmailVerified: true,
      });

      console.log(`✅ Admin user created successfully: ${adminUser.email}`);
    }

    console.log("🎉 Seeding completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Seeding failed:", error);
    process.exit(1);
  }
};

// Execute the script
seedDatabase();
