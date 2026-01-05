// ============================================
// FILE: src/helpers/fileUpload/utils.ts
// ============================================

import path from "path";

/**
 * Generate unique filename to prevent collisions
 */
export const generateFileName = (originalName: string): string => {
  const timestamp = Date.now();
  const randomString = Math.random().toString(36).substring(2, 15);
  const ext = path.extname(originalName);
  const nameWithoutExt = path.basename(originalName, ext);

  // Clean filename: remove special characters
  const cleanName = nameWithoutExt.replace(/[^a-zA-Z0-9-_]/g, "_");

  return `${cleanName}_${timestamp}_${randomString}${ext}`;
};

/**
 * Get folder path based on file type
 */
export const getFolderByMimetype = (mimetype: string): string => {
  if (mimetype.startsWith("image/")) return "images";
  if (mimetype.startsWith("video/")) return "videos";
  if (mimetype.startsWith("audio/")) return "audio";
  if (mimetype.includes("pdf")) return "documents/pdf";
  if (
    mimetype.includes("word") ||
    mimetype.includes("document") ||
    mimetype.includes("sheet") ||
    mimetype.includes("excel")
  ) {
    return "documents";
  }
  return "files";
};

/**
 * Get file category from mimetype
 */
export const getFileCategory = (mimetype: string): string => {
  if (mimetype.startsWith("image/")) return "image";
  if (mimetype.startsWith("video/")) return "video";
  if (mimetype.startsWith("audio/")) return "audio";
  if (mimetype.includes("pdf") || mimetype.includes("document") || mimetype.includes("sheet")) {
    return "document";
  }
  return "generic";
};
