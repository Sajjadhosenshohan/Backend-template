import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

export default {
  env: process.env.NODE_ENV || "development",
  port: process.env.PORT || 5000,
  database_url: process.env.DATABASE_URL!,

  client_url: process.env.CLIENT_URL!,
  backend_url: process.env.BACKEND_URL!,

  jwt: {
    access_secret: process.env.JWT_ACCESS_SECRET!,
    refresh_secret: process.env.JWT_REFRESH_SECRET!,
    access_expires_in: process.env.JWT_ACCESS_EXPIRES_IN || "7d",
    refresh_expires_in: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
  },

  stripe: {
    stripe_secret_key: process.env.STRIPE_SECRET_KEY!,
    stripe_webhook_secret: process.env.STRIPE_WEBHOOK_SECRET!,
    client_url: process.env.CLIENT_URL!,
  },

  brevo: {
    api_key: process.env.BREVO_API_KEY!,
    sender_email: process.env.BREVO_SENDER_EMAIL!,
    sender_name: process.env.BREVO_SENDER_NAME!,
  },

  otp_expiry_minutes: Number(process.env.OTP_EXPIRY_MINUTES) || 10,

  // Super Admin — now properly split
  super_admin: {
    email: process.env.SUPER_ADMIN_EMAIL!,
    password: process.env.SUPER_ADMIN_PASSWORD!,
    name: process.env.SUPER_ADMIN_NAME || "Super Admin",
  },

  aws: {
    region: process.env.AWS_REGION!,
    access_key_id: process.env.AWS_ACCESS_KEY_ID!,
    secret_access_key: process.env.AWS_SECRET_ACCESS_KEY!,
    s3_bucket_name: process.env.AWS_S3_BUCKET_NAME!,
  },
  agora: {
    app_id: process.env.AGORA_APP_ID,
    app_certificate: process.env.AGORA_APP_CERTIFICATE,

    customer_id: process.env.AGORA_CUSTOMER_ID,
    customer_secret: process.env.AGORA_CUSTOMER_SECRET,
  },
  redis: {
    url: process.env.REDIS_URL || "redis://localhost:6379",
  },
};
