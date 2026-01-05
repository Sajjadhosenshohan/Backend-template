// ============================================
// FILE: src/helpers/fileUpload/cloudinaryUploader.ts
// ============================================

import { v2 as cloudinary } from "cloudinary";
import multer from "multer";
import { uploadConfig } from "./config";
import { FileUploadOptions, UploadedFile } from "./types";
import { generateFileName, getFileCategory } from "./utils";


// Configure Cloudinary (call this in your config file)
export const configureCloudinary = (cloudName: string, apiKey: string, apiSecret: string) => {
  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    timeout: 600000, // 10 minutes
  });
};

/**
 * Upload file to Cloudinary
 */
export const uploadToCloudinary = async (
  file: Express.Multer.File,
  folder?: string
): Promise<UploadedFile> => {
  try {
    const category = getFileCategory(file.mimetype);
    const uploadFolder = folder || uploadConfig.cloudinaryFolders[category as keyof typeof uploadConfig.cloudinaryFolders];
    
    const resourceType = category === "video" ? "video" : category === "image" ? "image" : "raw";

    const result = await cloudinary.uploader.upload(
      `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
      {
        folder: uploadFolder,
        resource_type: resourceType,
        public_id: generateFileName(file.originalname).split(".")[0],
        timeout: 600000,
      }
    );

    return {
      url: result.secure_url,
      publicId: result.public_id,
      filename: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      folder: uploadFolder,
    };
  } catch (error: any) {
    console.error("Cloudinary upload error:", error);
    throw new Error(`Failed to upload file to Cloudinary: ${error.message}`);
  }
};

/**
 * Upload multiple files to Cloudinary
 */
export const uploadMultipleToCloudinary = async (
  files: Express.Multer.File[],
  folder?: string
): Promise<UploadedFile[]> => {
  const uploadPromises = files.map((file) => uploadToCloudinary(file, folder));
  return Promise.all(uploadPromises);
};

/**
 * Delete file from Cloudinary
 */
export const deleteFromCloudinary = async (publicId: string): Promise<any> => {
  try {
    const result = await cloudinary.uploader.destroy(publicId);
    return result;
  } catch (error) {
    console.error("Cloudinary delete error:", error);
    throw new Error("Failed to delete file from Cloudinary");
  }
};

/**
 * Extract public ID from Cloudinary URL
 */
export const extractCloudinaryPublicId = (url: string): string => {
  const parts = url.split("/");
  const fileWithExtension = parts[parts.length - 1];
  const publicId = fileWithExtension.split(".")[0];
  const folder = parts[parts.length - 2];
  return `${folder}/${publicId}`;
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

// ===== PREDEFINED CLOUDINARY UPLOADERS (Memory Storage) =====

const createMemoryUpload = (allowedTypes?: string[], maxSize?: number, maxCount?: number) => {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxSize || uploadConfig.limits.generic, files: maxCount || uploadConfig.maxCounts.generic },
    fileFilter: createFileFilter(allowedTypes),
  });
};

export const cloudinaryImageUpload = createMemoryUpload(
  uploadConfig.mimeTypes.image,
  uploadConfig.limits.image,
  uploadConfig.maxCounts.images
);

export const cloudinaryDocumentUpload = createMemoryUpload(
  uploadConfig.mimeTypes.document,
  uploadConfig.limits.document,
  uploadConfig.maxCounts.documents
);

export const cloudinaryAudioUpload = createMemoryUpload(
  uploadConfig.mimeTypes.audio,
  uploadConfig.limits.audio,
  uploadConfig.maxCounts.audio
);

export const cloudinaryVideoUpload = createMemoryUpload(
  uploadConfig.mimeTypes.video,
  uploadConfig.limits.video,
  uploadConfig.maxCounts.videos
);

export const cloudinaryGenericUpload = createMemoryUpload(
  undefined,
  uploadConfig.limits.generic,
  uploadConfig.maxCounts.generic
);

/**
 * Cloudinary Uploader - Main Export
 */
export const cloudinaryUploader = {
  // Single file uploads
  image: cloudinaryImageUpload.single("file"),
  avatar: cloudinaryImageUpload.single("avatar"),
  profileImage: cloudinaryImageUpload.single("file"),
  document: cloudinaryDocumentUpload.single("file"),
  pdf: cloudinaryDocumentUpload.single("pdf"),
  audio: cloudinaryAudioUpload.single("audio"),
  video: cloudinaryVideoUpload.single("video"),
  anyFile: cloudinaryGenericUpload.single("file"),
  signature: cloudinaryImageUpload.single("signature"),
  chatImage: cloudinaryImageUpload.single("chatImage"),

  // Multiple files (array)
  images: cloudinaryImageUpload.array("images", 50),
  documents: cloudinaryDocumentUpload.array("files", 200),
  audios: cloudinaryAudioUpload.array("audios", 10),
  videos: cloudinaryVideoUpload.array("videos", 5),
  anyFiles: cloudinaryGenericUpload.array("files", 200),

  // Multiple fields
  profileWithCover: cloudinaryImageUpload.fields([
    { name: "avatar", maxCount: 1 },
    { name: "coverImage", maxCount: 1 },
  ]),

  completeWorkDocuments: cloudinaryGenericUpload.fields([
    { name: "signature", maxCount: 1 },
    { name: "beforePhoto", maxCount: 10 },
    { name: "afterPhoto", maxCount: 10 },
  ]),

  chatAttachments: cloudinaryGenericUpload.fields([
    { name: "images", maxCount: 10 },
    { name: "documents", maxCount: 5 },
    { name: "audio", maxCount: 1 },
  ]),

  // Custom uploader
  custom: (fieldName: string, maxCount?: number, options?: FileUploadOptions) => {
    const uploader = createMemoryUpload(options?.allowedTypes, options?.maxSize, maxCount);
    return maxCount && maxCount > 1 ? uploader.array(fieldName, maxCount) : uploader.single(fieldName);
  },
};