// ============================================
// FILE: src/helpers/fileUpload/s3Uploader.ts
// ============================================

import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import multer from "multer";
import multerS3 from "multer-s3";
import { s3Client, S3_BUCKET_NAME } from "../../config/s3Client";
import { uploadConfig } from "./config";
import { generateFileName } from "./utils";
import { FileUploadOptions, MulterS3File, UploadedFile } from "./types";

/**
 * Create S3 storage configuration
 */
const createS3Storage = (folder: string, allowedTypes?: string[]) => {
  return multerS3({
    s3: s3Client,
    bucket: S3_BUCKET_NAME,
    contentType: multerS3.AUTO_CONTENT_TYPE,
    metadata: (req: any, file: any, cb: any) => {
      cb(null, {
        fieldName: file.fieldname,
        originalName: file.originalname,
        uploadedAt: new Date().toISOString(),
      });
    },
    key: (req: any, file: any, cb: any) => {
      const fileName = generateFileName(file.originalname);
      const key = `${folder}/${fileName}`;
      cb(null, key);
    },
  });
};

/**
 * Create file filter
 */
const createFileFilter = (allowedTypes?: string[]) => {
  return (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (!allowedTypes || allowedTypes.length === 0) {
      cb(null, true);
    } else if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type. Only ${allowedTypes.join(", ")} are allowed`) as any, false);
    }
  };
};

/**
 * Delete file from S3
 */
export const deleteS3File = async (key: string): Promise<void> => {
  const command = new DeleteObjectCommand({
    Bucket: S3_BUCKET_NAME,
    Key: key,
  });
  await s3Client.send(command);
};

/**
 * Extract S3 key from URL
 */
export const extractS3Key = (url: string): string => {
  const urlObj = new URL(url);
  return urlObj.pathname.substring(1); // Remove leading '/'
};

/**
 * Parse S3 uploaded files
 */
export const parseS3Files = (files: any): UploadedFile[] => {
  if (!files) return [];

  const fileArray = Array.isArray(files) ? files : [files];

  return fileArray.map((file: MulterS3File) => ({
    url: file.location,
    key: file.key,
    filename: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    folder: file.key.split("/")[0],
  }));
};

// ===== PREDEFINED S3 UPLOADERS =====

export const s3ImageUpload = multer({
  storage: createS3Storage(uploadConfig.s3Folders.images, uploadConfig.mimeTypes.image),
  limits: { fileSize: uploadConfig.limits.image, files: uploadConfig.maxCounts.images },
  fileFilter: createFileFilter(uploadConfig.mimeTypes.image),
});

export const s3DocumentUpload = multer({
  storage: createS3Storage(uploadConfig.s3Folders.documents, uploadConfig.mimeTypes.document),
  limits: { fileSize: uploadConfig.limits.document, files: uploadConfig.maxCounts.documents },
  fileFilter: createFileFilter(uploadConfig.mimeTypes.document),
});

export const s3AudioUpload = multer({
  storage: createS3Storage(uploadConfig.s3Folders.audio, uploadConfig.mimeTypes.audio),
  limits: { fileSize: uploadConfig.limits.audio, files: uploadConfig.maxCounts.audio },
  fileFilter: createFileFilter(uploadConfig.mimeTypes.audio),
});

export const s3VideoUpload = multer({
  storage: createS3Storage(uploadConfig.s3Folders.videos, uploadConfig.mimeTypes.video),
  limits: { fileSize: uploadConfig.limits.video, files: uploadConfig.maxCounts.videos },
  fileFilter: createFileFilter(uploadConfig.mimeTypes.video),
});

export const s3GenericUpload = multer({
  storage: createS3Storage(uploadConfig.s3Folders.generic),
  limits: { fileSize: uploadConfig.limits.generic, files: uploadConfig.maxCounts.generic },
  fileFilter: createFileFilter(),
});

/**
 * Create custom S3 uploader
 */
export const createS3Uploader = (options: FileUploadOptions) => {
  const folder = options.folder || uploadConfig.s3Folders.generic;
  const storage = createS3Storage(folder, options.allowedTypes);

  return multer({
    storage,
    limits: {
      fileSize: options.maxSize || uploadConfig.limits.generic,
      files: options.maxCount || uploadConfig.maxCounts.generic,
    },
    fileFilter: createFileFilter(options.allowedTypes),
  });
};

/**
 * S3 Uploader - Main Export
 */
export const sharedS3Uploader = {
  // Single file uploads
  image: s3ImageUpload.single("file"),
  avatar: s3ImageUpload.single("avatar"),
  profileImage: s3ImageUpload.single("file"),
  document: s3DocumentUpload.single("file"),
  pdf: s3DocumentUpload.single("pdf"),
  audio: s3AudioUpload.single("audio"),
  video: s3VideoUpload.single("video"),
  anyFile: s3GenericUpload.single("file"),
  signature: s3ImageUpload.single("signature"),
  chatImage: s3ImageUpload.single("chatImage"),

  // Multiple files (array)
  images: s3ImageUpload.array("images", 50),
  documents: s3DocumentUpload.array("files", 200),
  audios: s3AudioUpload.array("audios", 10),
  videos: s3VideoUpload.array("videos", 5),
  anyFiles: s3GenericUpload.array("files", 200),

  // Multiple fields
  profileWithCover: s3ImageUpload.fields([
    { name: "avatar", maxCount: 1 },
    { name: "coverImage", maxCount: 1 },
  ]),

  completeWorkDocuments: s3GenericUpload.fields([
    { name: "signature", maxCount: 1 },
    { name: "beforePhoto", maxCount: 10 },
    { name: "afterPhoto", maxCount: 10 },
  ]),

  chatAttachments: s3GenericUpload.fields([
    { name: "images", maxCount: 10 },
    { name: "documents", maxCount: 5 },
    { name: "audio", maxCount: 1 },
  ]),

  verificationDocuments: s3DocumentUpload.fields([
    { name: "idCard", maxCount: 2 },
    { name: "proofOfAddress", maxCount: 2 },
    { name: "other", maxCount: 5 },
  ]),

  //  NEW: Post media uploads (images + videos)
  postMedia: s3GenericUpload.fields([
    { name: "imageFiles", maxCount: 10 },
    { name: "videoFiles", maxCount: 5 },
  ]),

  // Custom uploader
  custom: (fieldName: string, maxCount?: number, options?: FileUploadOptions) => {
    const uploader = createS3Uploader(options || {});
    return maxCount && maxCount > 1 ? uploader.array(fieldName, maxCount) : uploader.single(fieldName);
  },
};
