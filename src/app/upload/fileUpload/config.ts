// ============================================
// FILE: src/shared/fileUpload/config.ts
// ============================================

export const uploadConfig = {
  // File size limits (in bytes)
  limits: {
    image: 50 * 1024 * 1024, // 50MB
    document: 500 * 1024 * 1024, // 500MB
    audio: 100 * 1024 * 1024, // 100MB
    video: 500 * 1024 * 1024, // 500MB
    generic: 500 * 1024 * 1024, // 500MB
  },

  // Maximum file counts
  maxCounts: {
    single: 1,
    images: 50,
    documents: 200,
    audio: 10,
    videos: 5,
    generic: 200,
  },

  // Allowed MIME types
  mimeTypes: {
    image: [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/gif",
      "image/webp",
      "image/svg+xml",
    ],
    document: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-powerpoint",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "text/plain",
      "text/csv",
    ],
    audio: [
      "audio/mpeg",
      "audio/mp3",
      "audio/wav",
      "audio/ogg",
      "audio/webm",
      "audio/aac",
      "audio/flac",
    ],
    video: [
      "video/mp4",
      "video/mpeg",
      "video/quicktime",
      "video/x-msvideo",
      "video/webm",
      "video/x-matroska",
    ],
  },

  // S3 folder paths
  s3Folders: {
    images: "uploads/images",
    documents: "uploads/documents",
    audio: "uploads/audio",
    videos: "uploads/videos",
    profiles: "uploads/profiles",
    signatures: "uploads/signatures",
    generic: "uploads/files",
  },

  // Cloudinary folder paths
  cloudinaryFolders: {
    images: "uploads/images",
    documents: "uploads/documents",
    audio: "uploads/audio",
    videos: "uploads/videos",
    profiles: "uploads/profiles",
    signatures: "uploads/signatures",
    generic: "uploads/files",
  },
};
