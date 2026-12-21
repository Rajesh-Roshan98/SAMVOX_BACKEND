# Use a lightweight Node.js image
FROM node:20-alpine

# Set working directory
WORKDIR /usr/src/app

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies strictly from lockfile
RUN npm ci --only=production

# Copy the rest of the application code
COPY . .

# Switch to non-root user
RUN chown -R node:node /usr/src/app
USER node

# Expose the application port
EXPOSE 5000

# Start the application
CMD ["node", "src/server.js"]