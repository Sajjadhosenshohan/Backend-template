import { Request, Response, NextFunction } from "express";
import { deleteS3File, uploadConfig } from "../../upload/fileUpload";

/**
 * Helper: Determine media type from mimetype
 */
const getMediaType = (mimetype: string): "image" | "document" | "audio" | "video" | null => {
  if (uploadConfig.mimeTypes.image.includes(mimetype)) return "image";
  if (uploadConfig.mimeTypes.document.includes(mimetype)) return "document";
  if (uploadConfig.mimeTypes.audio.includes(mimetype)) return "audio";
  if (uploadConfig.mimeTypes.video.includes(mimetype)) return "video";
  return null;
};

/**
 * Helper: Get max file size based on media type
 */
const getMaxSize = (type: "image" | "document" | "audio" | "video"): number => {
  return uploadConfig.limits[type] || uploadConfig.limits.generic;
};

/**
 * Helper: Format file size for display
 */
const formatFileSize = (bytes: number): string => {
  return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
};

/**
 * Upload single media file
 */
export const uploadMedia = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "No file uploaded",
      });
    }

    const file = req.file as any;
    const fileUrl = req.body.file;
    const fileKey = req.body.fileKey;

    // Determine media type from mimetype
    const mediaType = getMediaType(file.mimetype);

    // Validate file type
    if (!mediaType) {
      // Delete uploaded file if invalid type
      if (fileKey) {
        await deleteS3File(fileKey);
      }
      return res.status(400).json({
        success: false,
        message: "Invalid file type. Only images, documents, audio, and video files are allowed.",
        allowedTypes: {
          image: uploadConfig.mimeTypes.image,
          document: uploadConfig.mimeTypes.document,
          audio: uploadConfig.mimeTypes.audio,
          video: uploadConfig.mimeTypes.video,
        },
      });
    }

    // Validate file size based on type
    const maxSize = getMaxSize(mediaType);
    if (file.size > maxSize) {
      if (fileKey) {
        await deleteS3File(fileKey);
      }
      return res.status(400).json({
        success: false,
        message: `File size exceeds maximum allowed size for ${mediaType}`,
        details: {
          fileSize: formatFileSize(file.size),
          maxSize: formatFileSize(maxSize),
          mediaType,
        },
      });
    }

    // Return success response with file details
    return res.status(200).json({
      success: true,
      message: "Media uploaded successfully",
      data: {
        url: fileUrl,
        key: fileKey,
        type: mediaType,
        filename: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        sizeFormatted: formatFileSize(file.size),
      },
    });
  } catch (error) {
    console.error("❌ Media upload error:", error);
    next(error);
  }
};

/**
 * Upload multiple media files
 */
export const uploadMultipleMedia = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Check if files were uploaded
    if (!req.files || (Array.isArray(req.files) && req.files.length === 0)) {
      return res.status(400).json({
        success: false,
        message: "No files uploaded",
      });
    }

    const files = req.files as Express.Multer.File[];
    const fileUrls = req.body.files || [];
    const fileKeys = req.body.filesKeys || [];

    const validatedFiles = [];
    const errors = [];

    // Validate each file
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const fileUrl = fileUrls[i];
      const fileKey = fileKeys[i];

      const mediaType = getMediaType(file.mimetype);

      // Check if file type is valid
      if (!mediaType) {
        if (fileKey) {
          await deleteS3File(fileKey);
        }
        errors.push({
          filename: file.originalname,
          error: "Invalid file type",
          mimetype: file.mimetype,
        });
        continue;
      }

      // Check file size
      const maxSize = getMaxSize(mediaType);
      if (file.size > maxSize) {
        if (fileKey) {
          await deleteS3File(fileKey);
        }
        errors.push({
          filename: file.originalname,
          error: `File size exceeds maximum for ${mediaType}`,
          fileSize: formatFileSize(file.size),
          maxSize: formatFileSize(maxSize),
        });
        continue;
      }

      // File is valid
      validatedFiles.push({
        url: fileUrl,
        key: fileKey,
        type: mediaType,
        filename: file.originalname,
        mimetype: file.mimetype,
        size: file.size,
        sizeFormatted: formatFileSize(file.size),
      });
    }

    // Return response
    return res.status(200).json({
      success: true,
      message: `${validatedFiles.length} of ${files.length} file(s) uploaded successfully`,
      data: {
        files: validatedFiles,
        uploaded: validatedFiles.length,
        failed: errors.length,
        errors: errors.length > 0 ? errors : undefined,
      },
    });
  } catch (error) {
    console.error("❌ Multiple media upload error:", error);
    next(error);
  }
};

/**
 * Delete media file from S3
 */
export const deleteMedia = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { key } = req.params;

    if (!key) {
      return res.status(400).json({
        success: false,
        message: "File key is required",
      });
    }

    // Decode the key (handles URL encoding and nested paths)
    const decodedKey = decodeURIComponent(key);

    // Delete from S3
    await deleteS3File(decodedKey);

    return res.status(200).json({
      success: true,
      message: "Media deleted successfully",
      data: {
        key: decodedKey,
      },
    });
  } catch (error: any) {
    console.error("❌ Media delete error:", error);
    
    // Handle specific S3 errors
    if (error.name === "NoSuchKey") {
      return res.status(404).json({
        success: false,
        message: "File not found",
      });
    }
    
    next(error);
  }
};
