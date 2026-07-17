require("dotenv").config({ path: "../../.env" });
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const connectWithRetry = require("../../config/dbConnect");

const setupUserIndexes = require("../indexes/userIndexes");
const setupChatIndexes = require("../indexes/chatIndexes");
const setupMessageIndexes = require("../indexes/messageIndexes");
// 🔥 Added the new group index import
const setupGroupIndexes = require("../indexes/groupIndexes");

// 📦 Models
const User = require("../../models/User");
const Chat = require("../../models/Chat");
const Message = require("../../models/Message");
const Group = require("../../models/Group");

// 🧰 Constants
const {ROLES, MESSAGE_TYPES} = require("../../constants");

const seedDatabase = async () => {
  try {
    console.log("🌱 Starting Database Seeding Process...");

    // 1. Connect to Database
    await connectWithRetry(3, 2000);

    // 2. Build explicit indexes
    await setupUserIndexes(mongoose);
    await setupChatIndexes(mongoose);
    await setupMessageIndexes(mongoose);
    // 🔥 Execute the group index setup
    await setupGroupIndexes(mongoose);

    // 3. Clear existing development data (WARNING: Ensure you don't run this in production!)
    if (process.env.NODE_ENV === "development") {
      console.log("🗑️ Clearing old development data...");
      await User.deleteMany({});
      await Chat.deleteMany({});
      await Message.deleteMany({});
      await Group.deleteMany({});

      // 4. Create a default Admin User
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash("Admin@1234", salt);

      const adminUser = await User.create({
        username: "admin_master",
        email: "admin@chat.local",
        password: hashedPassword,
        // 🔥 FIX: Mapped your old firstName/lastName to the new unified 'name' field
        name: "System Admin",
        role: ROLES.SYSTEM.ADMIN || "admin",
        status: "online",
        isEmailVerified: true,
      });

      console.log(`✅ Admin user created successfully: ${adminUser.email}`);

      // ==========================================
      // 5. GENERATE DUMMY DATA FOR UPLOAD TESTING
      // ==========================================
      console.log("👥 Generating test users, groups, and media messages...");

      const users = await User.insertMany([
        {
          name: "Rajesh Roshan",
          username: "rajesh_r",
          email: "rajesh@example.com",
          password: hashedPassword,
          bio: "Full-Stack Web Developer | MCA Candidate",
          role: ROLES.SYSTEM.USER || "user",
          status: "online",
          isEmailVerified: true
        },
        {
          name: "S. Ganesh Kumar Prusty",
          username: "ganesh_k",
          email: "ganesh@example.com",
          password: hashedPassword,
          bio: "Software Engineering Collaborator",
          role: ROLES.SYSTEM.USER || "user",
          status: "offline",
          isEmailVerified: true
        },
        {
          name: "Om Prasad Gouda",
          username: "om_prasad",
          email: "om@example.com",
          password: hashedPassword,
          bio: "Backend Architect",
          role: ROLES.SYSTEM.USER || "user",
          status: "away",
          isEmailVerified: true
        },
        {
          name: "Mahesh Kumar Dakua",
          username: "mahesh_sir",
          email: "mahesh.guide@example.com",
          password: hashedPassword,
          bio: "Academic Research Advisor",
          role: ROLES.SYSTEM.USER || "user",
          status: "online",
          isEmailVerified: true
        }
      ]);

      // Create a 1-on-1 Chat
      const directChat = await Chat.create({
        participants: [users[0]._id, users[3]._id] 
      });

      // Create a Group Chat
      const projectGroup = await Group.create({
        name: "Cloud Security & UBA Research",
        description: "Detecting and Preventing Data Exfiltration in Cloud",
        creator: users[0]._id,
        admins: [users[0]._id],
        members: [users[0]._id, users[1]._id, users[2]._id], 
        isPublic: false
      });

      // Create Messages (Testing the new mediaDetails backpack!)
      const messages = await Message.insertMany([
        {
          targetId: directChat._id,
          targetModel: "Chat",
          sender: users[3]._id,
          type: MESSAGE_TYPES.TEXT || "text",
          content: "Have you finalized the Isolation Forest implementation for the anomaly detection?",
          readBy: [users[0]._id]
        },
        {
          targetId: projectGroup._id,
          targetModel: "Group",
          sender: users[0]._id,
          type: MESSAGE_TYPES.DOCUMENT || "document",
          content: "Here is the latest technical seminar report on Ethical Issues in IT.",
          mediaUrl: "cloudinary_url_here",
          mediaDetails: {
            fileName: "Ethical_Issues_Report_Final.pdf",
            mimeType: "application/pdf",
            size: 2048576 
          }
        },
        {
          targetId: projectGroup._id,
          targetModel: "Group",
          sender: users[1]._id,
          type: MESSAGE_TYPES.AUDIO || "audio",
          mediaUrl: "cloudinary_url_here",
          mediaDetails: {
            fileName: "audio-record-123.mp3",
            mimeType: "audio/mpeg",
            size: 512000,
            duration: 45 
          }
        }
      ]);

      // Update Last Messages for Inbox Sorting
      directChat.lastMessage = messages[0]._id;
      await directChat.save();

      projectGroup.lastMessage = messages[2]._id;
      await projectGroup.save();
      
      console.log("✉️ Seeded messages with new mediaDetails metadata.");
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