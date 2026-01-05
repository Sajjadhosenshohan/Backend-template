
import { S3Client } from "@aws-sdk/client-s3";
import config from ".";
// ============================================
// TYPE DECLARATIONS
// ============================================
declare global {
  namespace Express {
    namespace MulterS3 {
      interface File extends Multer.File {
        location: string;
        key: string;
        bucket: string;
        etag: string;
        metadata: any;
      }
    }
  }
}

// ============================================
// S3 CLIENT CONFIGURATION
// ============================================
export const s3Client = new S3Client({
  region: config.aws.region,
  credentials: {
    accessKeyId: config.aws.access_key_id!,
    secretAccessKey: config.aws.secret_access_key!,
  },
 forcePathStyle: false,
  // ✅ Add this to disable automatic checksum calculation
  requestChecksumCalculation: "WHEN_REQUIRED",
  // ✅ Or completely disable checksums
  // @ts-ignore - This option exists but may not be in types
  disableS3ExpressSessionAuth: true,
});

export const S3_BUCKET_NAME = config.aws.s3_bucket_name!;
