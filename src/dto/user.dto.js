/**
 * Administrative DTO for managing users (Used by Admin role).
 */
const UserDTO = {
  toAdminUpdateUser: (body) => {
    const data = {};
    
    // Admins can update sensitive fields that normal users cannot
    if (body.role !== undefined) data.role = body.role;
    if (body.isEmailVerified !== undefined) data.isEmailVerified = body.isEmailVerified;
    if (body.status !== undefined) data.status = body.status;
    
    return data;
  },
};

module.exports = UserDTO;