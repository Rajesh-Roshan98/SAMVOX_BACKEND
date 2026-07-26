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
        // 🔥 UPDATED: Perfectly matches your new Group schema (Array of Objects with Roles)
        members: [
          { user: users[0]._id, role: ROLES.GROUP.CREATOR || "creator" },
          { user: users[1]._id, role: ROLES.GROUP.MEMBER || "member" },
          { user: users[2]._id, role: ROLES.GROUP.MEMBER || "member" }
        ], 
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
        },
        // ==========================================
        // 🔥 NEW: SEEDING PHASE 1, 2, AND 3 FEATURES
        // ==========================================
        {
          // Phase 1: Reactions, Status Tracking, SeenBy
          targetId: directChat._id,
          targetModel: "Chat",
          sender: users[0]._id, 
          type: MESSAGE_TYPES.TEXT || "text",
          content: "Just to clarify on the Isolation Forest: I have not used z-scores and iqr values in my project yet.",
          status: { sent: true, delivered: true, seen: true },
          reactions: [{ userId: users[3]._id, emoji: "✅" }],
          seenBy: [{ userId: users[3]._id, seenAt: new Date() }]
        },
        {
          // Phase 2 & 3: Mentions, Pinned, and Poll
          targetId: projectGroup._id,
          targetModel: "Group",
          sender: users[0]._id,
          type: MESSAGE_TYPES.POLL || "poll",
          content: "When should we schedule the next UBA platform review? Note: the role-based admin and user logic is already defined.",
          poll: {
            question: "When should we schedule the next UBA platform review?",
            options: [
              { option: "Monday 10 AM", votes: [users[1]._id] },
              { option: "Wednesday 2 PM", votes: [] }
            ]
          },
          mentions: [users[1]._id, users[2]._id], 
          pinned: true 
        },
        {
          // Phase 3: Location and Disappearing Messages
          targetId: directChat._id,
          targetModel: "Chat",
          sender: users[3]._id,
          type: MESSAGE_TYPES.LOCATION || "location",
          content: "Let's meet at the campus to discuss.",
          location: {
            lat: 19.0526,
            lng: 83.8211,
            address: "GIET University Campus"
          },
          isDisappearing: true,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // Expires in 24 hours
        }
      ]);

      // Update Last Messages for Inbox Sorting
      directChat.lastMessage = messages[0]._id;
      await directChat.save();

      projectGroup.lastMessage = messages[2]._id;
      await projectGroup.save();
      
      console.log("✉️ Seeded messages with new mediaDetails metadata and Phase 1-3 features.");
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