# Enterprise Real-Time Chat Backend

A highly scalable, decoupled MERN stack backend built for real-time messaging, supporting multi-device login, group chats, and background processing.

## 🏗 Architecture
This project implements strict Separation of Concerns:
- **Controllers:** Handle HTTP traffic and pass data to Services.
- **Services:** Execute core business logic.
- **Repositories:** Abstract MongoDB operations (utilizing `.lean()` for high performance).
- **Socket Engine:** Maps one `userId` to multiple active devices dynamically.
- **Queues:** BullMQ handles email dispatch and Cloudinary processing asynchronously.

## 🚀 Getting Started

### Prerequisites
- Node.js (v18+)
- MongoDB
- Redis

### Installation
1. Clone the repository.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in your credentials.

### Running Locally
**Using Docker (Recommended)**
\`\`\`bash
docker-compose up -d
\`\`\`

**Manual Start**
\`\`\`bash
# Terminal 1: Ensure Redis & MongoDB are running locally
# Terminal 2:
npm run dev
\`\`\`

## 🛠 Available Scripts
- `npm start` - Starts the production server.
- `npm run dev` - Starts the development server using nodemon.
- `npm test` - Runs the Jest test suite.

## 🔐 Security Features
- **AES-256-GCM** encryption for sensitive data.
- **JWT Architecture:** Short-lived access tokens + long-lived refresh tokens.
- **Circuit Breakers:** Disconnects traffic gracefully if databases fail.
- **Global Rate Limiting:** Backed by Redis to prevent DDoS across clusters.