import multer from "multer";
import AppError from "../errors/AppError";

// Memory storage
const storage = multer.memoryStorage();

// Image-only filter (keep for profile, posts, etc.)
const imageFilter = (
  req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        400,
        "Invalid file type. Only JPEG, PNG, and WebP images are allowed"
      )
    );
  }
};

// NEW: Filter for documents (images + PDF) — for identity verification
const documentFilter = (
  req: Express.Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedTypes = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "application/pdf",
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new AppError(
        400,
        "Invalid file type. Only JPEG, PNG, WebP images and PDF are allowed"
      )
    );
  }
};

// Multer for images only
const uploadImage = multer({
  storage,
  fileFilter: imageFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
});

// Multer for documents (images + PDF)
const uploadDocument = multer({
  storage,
  fileFilter: documentFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
});

// Export both
export const uploadSingle = (fieldName: string = "image") =>
  uploadImage.single(fieldName);

export const uploadMultiple = (
  fieldName: string = "images",
  maxCount: number = 10
) => uploadImage.array(fieldName, maxCount);

export const uploadFields = (fields: { name: string; maxCount: number }[]) =>
  uploadImage.fields(fields);

// NEW: For identity verification documents
export const uploadDocumentFields = (
  fields: { name: string; maxCount: number }[]
) => uploadDocument.fields(fields);

export default uploadImage; // Keep default as image-only
