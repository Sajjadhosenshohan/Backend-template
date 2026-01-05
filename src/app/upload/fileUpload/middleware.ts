// ============================================
// FILE: src/helpers/fileUpload/middleware.ts
// ============================================

import { Request, Response, NextFunction } from "express";
import { MulterS3File } from "./types";
import { uploadToCloudinary, uploadMultipleToCloudinary } from "./cloudinaryUploader";
import { parseS3Files } from "./s3Uploader";

/**
 * Middleware to parse JSON data from form-data
 * Use this when sending JSON in 'data' field
 */
export const parseFormData = (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.body?.data) {
      req.body = JSON.parse(req.body.data);
    }
    next();
  } catch (error) {
    res.status(400).json({ success: false, message: "Invalid JSON data in form" });
  }
};

/**
 * Middleware to handle S3 file uploads
 * Attaches file URL(s) to req.body
 */
export const parseHandleS3Upload = (fieldName: string = "file") => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      // Parse JSON data if exists
      if (req.body?.data) {
        req.body = JSON.parse(req.body.data);
      }

      // Handle single file
      if (req.file) {
        const s3File = req.file as MulterS3File;

        // Store both URL and key
        req.body[fieldName] = s3File.location;
        req.body[`${fieldName}Key`] = s3File.key;

        console.log(`✅ File uploaded to S3:`, {
          url: s3File.location,
          key: s3File.key,
          size: s3File.size,
        });
      }

      // Handle multiple files (array)
      if (req.files && Array.isArray(req.files)) {
        const uploadedFiles = parseS3Files(req.files);
        req.body[fieldName] = uploadedFiles.map((f) => f.url);
        req.body[`${fieldName}Keys`] = uploadedFiles.map((f) => f.key);
        console.log(`✅ ${uploadedFiles.length} files uploaded to S3`);
      }

      // Handle multiple fields
      if (req.files && !Array.isArray(req.files)) {
        const filesObj = req.files as { [fieldname: string]: Express.Multer.File[] };
        Object.keys(filesObj).forEach((field) => {
          const uploadedFiles = parseS3Files(filesObj[field]);
          // ✅ ALWAYS return arrays
          req.body[field] = uploadedFiles.map((f) => f.url);
          req.body[`${field}Keys`] = uploadedFiles.map((f) => f.key);
        });
        console.log(`✅ Multiple fields uploaded to S3`);
      }

      next();
    } catch (error) {
      console.error("❌ S3 upload error:", error);
      res.status(400).json({ success: false, message: "File upload failed" });
    }
  };
};
/**
 * Middleware to handle Cloudinary file uploads
 * Uploads files to Cloudinary and attaches URLs to req.body
 */
export const handleCloudinaryUpload = (fieldName: string = "file", folder?: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Parse JSON data if exists
      if (req.body?.bodyData) {
        req.body = JSON.parse(req.body.bodyData);
      }

      // Handle single file
      if (req.file) {
        const uploadedFile = await uploadToCloudinary(req.file, folder);
        req.body[fieldName] = uploadedFile.url;
        req.body[`${fieldName}PublicId`] = uploadedFile.publicId;
        console.log(`✅ File uploaded to Cloudinary:`, uploadedFile);
      }

      // Handle multiple files (array)
      if (req.files && Array.isArray(req.files)) {
        const uploadedFiles = await uploadMultipleToCloudinary(req.files, folder);
        req.body[fieldName] = uploadedFiles.map((f) => f.url);
        req.body[`${fieldName}PublicIds`] = uploadedFiles.map((f) => f.publicId);
        console.log(`✅ ${uploadedFiles.length} files uploaded to Cloudinary`);
      }

      // Handle multiple fields
      if (req.files && !Array.isArray(req.files)) {
        const filesObj = req.files as { [fieldname: string]: Express.Multer.File[] };
        for (const field of Object.keys(filesObj)) {
          const uploadedFiles = await uploadMultipleToCloudinary(filesObj[field], folder);
          req.body[field] = uploadedFiles.length === 1 ? uploadedFiles[0].url : uploadedFiles.map((f) => f.url);
          req.body[`${field}PublicIds`] = uploadedFiles.map((f) => f.publicId);
        }
        console.log(`✅ Multiple fields uploaded to Cloudinary`);
      }

      next();
    } catch (error: any) {
      console.error("❌ Cloudinary upload error:", error);
      res.status(400).json({ success: false, message: error.message || "File upload failed" });
    }
  };
};

/**
 * Error handling middleware for multer errors
 */
export const parseHandleUploadError = (err: any, req: Request, res: Response, next: NextFunction) => {
  if (err) {
    console.error("❌ Upload error:", err);
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({
        success: false,
        message: "File size exceeds the allowed limit",
      });
    }
    if (err.code === "LIMIT_FILE_COUNT") {
      return res.status(400).json({
        success: false,
        message: "Too many files uploaded",
      });
    }
    if (err.message) {
      return res.status(400).json({
        success: false,
        message: err.message,
      });
    }
    return res.status(500).json({
      success: false,
      message: "File upload failed",
    });
  }
  next();
};