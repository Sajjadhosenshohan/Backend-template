import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";

import sharp from "sharp";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { v4 as uuidv4 } from "uuid";
import config from "../config";
import AppError from "../errors/AppError";

// Initialize S3 Client
const s3Client = new S3Client({
  region: config.aws.region,
  credentials: {
    accessKeyId: config.aws.access_key_id,
    secretAccessKey: config.aws.secret_access_key,
  },
});

// Allowed file types
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
];

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// Proper Sharp fit types
// type SharpFit = keyof sharp.ResizeOptions["fit"]; // "cover" | "contain" | "fill" | "inside" | "outside"

export interface IUploadOptions {
  folder?: string;
  resize?: {
    width?: number;
    height?: number;
    fit?: "cover" | "contain" | "fill" | "inside" | "outside";
  };
  quality?: number;
}

export interface IUploadedFile {
  key: string;
  url: string;
  bucket: string;
  size: number;
  mimetype: string;
}

/**
 * Validate uploaded file
 */
const validateFile = (file: Express.Multer.File): void => {
  if (!file) {
    throw new AppError(400, "No file provided");
  }

  if (!ALLOWED_TYPES.includes(file.mimetype)) {
    throw new AppError(
      400,
      "Invalid file type. Only JPEG, JPG, PNG, WebP images and PDF are allowed"
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new AppError(400, "File size exceeds 5MB limit");
  }
};

/**
 * Process image with Sharp → resize + convert to WebP
 */
const processImage = async (
  buffer: Buffer,
  options?: IUploadOptions
): Promise<Buffer> => {
  let image = sharp(buffer);

  if (options?.resize) {
    image = image.resize({
      width: options.resize.width,
      height: options.resize.height,
      fit: options.resize.fit ?? "cover",
      withoutEnlargement: true,
    });
  }

  image = image.webp({
    quality: options?.quality || 80,
    effort: 6,
  });

  return await image.toBuffer();
};

/**
 * Generate unique S3 key
 */
const generateS3Key = (
  originalName: string,
  folder?: string
): { key: string; filename: string } => {
  const timestamp = Date.now();
  const uuid = uuidv4().split("-")[0];
  const sanitizedName = originalName
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9]/g, "-")
    .toLowerCase()
    .substring(0, 30);

  const extMatch = originalName.match(/\.(pdf)$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : "webp";
  const filename = `${sanitizedName}-${timestamp}-${uuid}.${ext}`;
  const key = folder ? `${folder}/${filename}` : filename;

  return { key, filename };
};

/**
 * Upload processed image (WebP conversion)
 */
export const uploadImageToS3 = async (
  file: Express.Multer.File,
  options?: IUploadOptions
): Promise<IUploadedFile> => {
  try {
    validateFile(file);

    if (file.mimetype === "application/pdf") {
      throw new AppError(400, "Use uploadFileToS3 for PDF files");
    }

    const processedBuffer = await processImage(file.buffer, options);

    const { key } = generateS3Key(file.originalname, options?.folder);

    const command = new PutObjectCommand({
      Bucket: config.aws.s3_bucket_name,
      Key: key,
      Body: processedBuffer,
      ContentType: "image/webp",
      CacheControl: "max-age=31536000",
    });

    await s3Client.send(command);

    const url = `https://${config.aws.s3_bucket_name}.s3.${config.aws.region}.amazonaws.com/${key}`;

    return {
      key,
      url,
      bucket: config.aws.s3_bucket_name,
      size: processedBuffer.length,
      mimetype: "image/webp",
    };
  } catch (error: any) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, `Image upload failed: ${error.message}`);
  }
};

/**
 * Upload raw file (PDF or sensitive docs – no processing)
 */
export const uploadFileToS3 = async (
  file: Express.Multer.File,
  options?: { folder?: string }
): Promise<IUploadedFile> => {
  try {
    validateFile(file);

    const { key } = generateS3Key(file.originalname, options?.folder);

    const command = new PutObjectCommand({
      Bucket: config.aws.s3_bucket_name,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      CacheControl: "private,no-store",
    });

    await s3Client.send(command);

    const url = `https://${config.aws.s3_bucket_name}.s3.${config.aws.region}.amazonaws.com/${key}`;

    return {
      key,
      url,
      bucket: config.aws.s3_bucket_name,
      size: file.buffer.length,
      mimetype: file.mimetype,
    };
  } catch (error: any) {
    if (error instanceof AppError) throw error;
    throw new AppError(500, `File upload failed: ${error.message}`);
  }
};

/**
 * Upload multiple images
 */
export const uploadMultipleImagesToS3 = async (
  files: Express.Multer.File[],
  options?: IUploadOptions
): Promise<IUploadedFile[]> => {
  if (!files || files.length === 0) {
    throw new AppError(400, "No files provided");
  }

  const promises = files.map((file) => uploadImageToS3(file, options));
  return await Promise.all(promises);
};

/**
 * Delete from S3
 */
export const deleteImageFromS3 = async (key: string): Promise<void> => {
  try {
    const command = new DeleteObjectCommand({
      Bucket: config.aws.s3_bucket_name,
      Key: key,
    });
    await s3Client.send(command);
  } catch (error: any) {
    console.error("S3 delete failed:", error);
  }
};

export const deleteMultipleImagesFromS3 = async (
  keys: string[]
): Promise<void> => {
  const promises = keys.map((key) => deleteImageFromS3(key));
  await Promise.allSettled(promises);
};

/**
 * Extract key from URL
 */
export const extractS3KeyFromUrl = (url: string): string | null => {
  if (!url) return null;

  try {
    const urlObj = new URL(url);
    return decodeURIComponent(urlObj.pathname.substring(1));
  } catch {
    return null;
  }
};

/**
 * Presigned URL for private files
 */
export const getPresignedUrl = async (
  key: string,
  expiresIn: number = 3600
): Promise<string> => {
  try {
    const command = new GetObjectCommand({
      Bucket: config.aws.s3_bucket_name,
      Key: key,
    });

    return await getSignedUrl(s3Client, command, { expiresIn });
  } catch (error: any) {
    throw new AppError(
      500,
      `Failed to generate presigned URL: ${error.message}`
    );
  }
};

/**
 * Replace image/file – upload new, delete old (type-safe, no `as any`)
 */
export const replaceImage = async (
  oldUrl: string | null | undefined,
  newFile: Express.Multer.File,
  options?: IUploadOptions
): Promise<IUploadedFile> => {
  let newUploaded: IUploadedFile;

  if (newFile.mimetype === "application/pdf") {
    newUploaded = await uploadFileToS3(newFile, { folder: options?.folder });
  } else {
    newUploaded = await uploadImageToS3(newFile, options);
  }

  if (oldUrl) {
    const oldKey = extractS3KeyFromUrl(oldUrl);
    if (oldKey) {
      deleteImageFromS3(oldKey).catch((err) =>
        console.error("Failed to delete old file:", err)
      );
    }
  }

  return newUploaded;
};

export default s3Client;
