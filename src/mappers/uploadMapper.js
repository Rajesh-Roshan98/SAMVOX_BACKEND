/**
 * Formats the DTO into the exact JSON response the frontend expects.
 * Strips away internal backend data to keep the payload lightweight and secure.
 */
const UploadMapper = {
  toUploadResponse: (dto) => {
    return {
      url: dto.url,
      publicId: dto.publicId || null,
      resourceType: dto.resourceType || "image",
      fileName: dto.fileName,
      mimeType: dto.mimeType,
      size: dto.size,
      duration: dto.duration || 0
    };
  }
};

module.exports = UploadMapper;