import path from "path";
import dotenv from "dotenv";

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === "") {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  port: Number(process.env.PORT ?? 5000),
  clientUrl: process.env.CLIENT_URL ?? "http://localhost:3000",

  mongodbUri: required("MONGODB_URI"),

  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  cookieName: process.env.COOKIE_NAME ?? "token",

  // Where uploaded listing images are written. Relative paths resolve from the
  // process working directory (the backend folder / /app in Docker).
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? "uploads"),

  // When S3_BUCKET is set, uploaded images go to S3 instead of uploadDir. The
  // SDK reads AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY from the environment.
  s3: {
    bucket: (process.env.S3_BUCKET ?? process.env.AWS_S3_BUCKET_NAME)?.trim() || null,
    region: process.env.AWS_REGION?.trim() || "us-east-1",
  },

  superAdmin: {
    firstName: process.env.SUPER_ADMIN_FIRST_NAME,
    lastName: process.env.SUPER_ADMIN_LAST_NAME,
    email: process.env.SUPER_ADMIN_EMAIL,
    password: process.env.SUPER_ADMIN_PASSWORD,
    phone: process.env.SUPER_ADMIN_PHONE,
  },

  // Which proxies to believe X-Forwarded-For from (Express "trust proxy").
  // The default trusts private networks only — the Next.js server and Docker
  // network — so the rate limiters see each visitor's IP, not the proxy's.
  trustProxy: process.env.TRUST_PROXY ?? "loopback, linklocal, uniquelocal",

  // General limit for every /api route (per client IP, per minute).
  apiRateLimit: {
    windowMs: Number(process.env.API_RATE_LIMIT_WINDOW_MS ?? 60 * 1000),
    max: Number(process.env.API_RATE_LIMIT_MAX ?? 300),
  },

  authRateLimit: {
    windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
    max: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 20),
  },

  // If SMTP_USER/SMTP_PASS are unset, mailer.service.ts falls back to logging
  // emails to the console instead of sending them — see that file.
  smtp: {
    host: process.env.SMTP_HOST ?? "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT ?? 465),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM ?? `Guryo <${process.env.SMTP_USER ?? "no-reply@guryo.local"}>`,
  },

  // Inbox that receives contact-form messages. Defaults to the SMTP account.
  contactEmail: process.env.CONTACT_EMAIL ?? process.env.SMTP_USER,
};
