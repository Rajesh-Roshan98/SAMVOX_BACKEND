/**
 * Extracts safe fields for profile updates (Input DTO).
 * Prevents Mass Assignment vulnerabilities by strictly dropping injected fields 
 * like role, email, password, or verification status.
 */
const ProfileDTO = {
  toUpdateProfile: (body) => {
    const data = {};
    
    // Map only the allowed identity fields.
    // Using !== undefined allows users to intentionally send an empty string (e.g., clearing their bio)
    if (body.name !== undefined) data.name = body.name;
    if (body.bio !== undefined) data.bio = body.bio;
    if (body.avatar !== undefined) data.avatar = body.avatar;
    if (body.username !== undefined) data.username = body.username;
    if (body.coverImage !== undefined) data.coverImage = body.coverImage;
    
    return data;
  },
};

module.exports = ProfileDTO;