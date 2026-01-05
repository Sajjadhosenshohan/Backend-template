// ============================================
// FILE: src/helpers/fileUpload/types.ts
// ============================================

export interface UploadedFile {
  url: string;
  key?: string; // For S3
  publicId?: string; // For Cloudinary
  filename: string;
  mimetype: string;
  size: number;
  folder: string;
}

export interface FileUploadOptions {
  folder?: string;
  allowedTypes?: string[];
  maxSize?: number;
  maxCount?: number;
}

export type UploadProvider = "s3" | "cloudinary" | "memory";

export interface MulterS3File extends Express.Multer.File {
  location: string;
  key: string;
  bucket: string;
  etag: string;
}