module.exports = {
  // ... (your existing swagger config like openapi, info, servers) ...

  paths: {
    // ... (any other routes you already have) ...

    "/api/profile/update": {
      patch: {
        summary: "Update user profile",
        description: "Updates the logged-in user's public and private profile details.",
        tags: ["Profile"],
        security: [{ bearerAuth: [] }], // Assuming you use JWT authentication
        
        // 👇 Here is your exact logic, safely wrapped inside the 'patch' object
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                minProperties: 1, // Ensures at least one field is sent
                properties: {
                  name: {
                    type: "string",
                    minLength: 2,
                    maxLength: 50,
                    description: "Allows letters, spaces, hyphens, and apostrophes.",
                    example: "O'Connor Mary-Jane"
                  },
                  username: {
                    type: "string",
                    minLength: 3,
                    maxLength: 30,
                    description: "Alphanumeric and underscores only.",
                    example: "rajesh_123"
                  },
                  bio: {
                    type: "string",
                    maxLength: 150,
                    example: "Full-Stack MERN Developer specializing in anomaly detection."
                  },
                  avatar: {
                    type: "string",
                    format: "uri",
                    maxLength: 500,
                    description: "Must be a valid HTTP/HTTPS URL pointing to Cloudinary or similar storage.",
                    example: "https://res.cloudinary.com/demo/image/upload/v1/avatar.jpg"
                  },
                  coverImage: {
                    type: "string",
                    format: "uri",
                    maxLength: 500,
                    example: "https://res.cloudinary.com/demo/image/upload/v1/cover.jpg"
                  }
                }
              }
            }
          }
        },
        responses: {
          200: {
            description: "Profile updated successfully"
          },
          400: {
            description: "Validation failed"
          },
          409: {
            description: "Username already exists"
          }
        }
      }
    }
  }
};