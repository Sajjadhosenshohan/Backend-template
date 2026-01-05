// ============================================
// FILE: src/routes/mediaUpload.routes.ts
// ============================================

import { Router } from "express";
import auth from "../../middlewares/authMiddleware";
import { sharedS3Uploader } from "../../upload/fileUpload";
import { parseHandleS3Upload, parseHandleUploadError } from "../../upload/fileUpload/middleware";
import { uploadMedia, uploadMultipleMedia } from "./media-upload.controller";


const router = Router();

/**
 * @route   POST /api/media-upload
 * @desc    Upload single media file (image, document, audio, video)
 * @access  Private
 * @body    file: File (multipart/form-data)
 */
router.post(
  "/",
  auth(),
  sharedS3Uploader.anyFile,
  parseHandleS3Upload("file"),
  parseHandleUploadError,
  uploadMedia
);

/**
 * @route   POST /api/media-upload/multiple
 * @desc    Upload multiple media files at once
 * @access  Private
 * @body    files: File[] (multipart/form-data)
 */
router.post(
  "/multiple",
  auth(),
  sharedS3Uploader.anyFiles,
  parseHandleS3Upload("files"),
  parseHandleUploadError,
  uploadMultipleMedia
);

/**
 * @route   DELETE /api/media-upload/:key
 * @desc    Delete media file from S3
 * @access  Private
 * @params  key: string (URL encoded S3 key)
 */
// router.delete(
//   "/media-upload/:key(*)",
//   auth(),
//   deleteMedia
// );

export const MediaUploadRoutes = router;