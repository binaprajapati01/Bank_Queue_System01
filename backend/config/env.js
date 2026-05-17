import dotenv from "dotenv";

dotenv.config();

export const env = {
  mongoUri: process.env.MONGO_URI || "mongodb://127.0.0.1:27017/queueSystemDB",
  port: Number(process.env.PORT || 5000),
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  nodeEnv: process.env.NODE_ENV || "development",
  jwtSecret: process.env.JWT_SECRET || "queue-system-dev-secret",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  authCookieName: process.env.AUTH_COOKIE_NAME || "queue_auth",
  authCookieSecure: process.env.AUTH_COOKIE_SECURE === "true",
  authCookieSameSite: process.env.AUTH_COOKIE_SAME_SITE || "lax",
  queueName: process.env.QUEUE_NAME || "Bank Queue Management System",
  defaultAdminEmail: process.env.DEFAULT_ADMIN_EMAIL || "admin@gmail.com",
  defaultAdminPassword: process.env.DEFAULT_ADMIN_PASSWORD || "123456",
  defaultStaffEmail: process.env.DEFAULT_STAFF_EMAIL || "staff@gmail.com",
  defaultStaffPassword: process.env.DEFAULT_STAFF_PASSWORD || "123456",
  defaultStaffServiceType: process.env.DEFAULT_STAFF_SERVICE_TYPE || "loan",
  emailHost: process.env.EMAIL_HOST || "",
  emailPort: Number(process.env.EMAIL_PORT || 587),
  emailSecure: process.env.EMAIL_SECURE === "true",
  emailUser: process.env.EMAIL_USER || "",
  emailPass: process.env.EMAIL_PASS || "",
  emailFrom: process.env.EMAIL_FROM || process.env.EMAIL_USER || "",
  emailReplyTo: process.env.EMAIL_REPLY_TO || process.env.EMAIL_FROM || process.env.EMAIL_USER || "",
  smsProvider: (process.env.SMS_PROVIDER || "").trim().toLowerCase(),
  smsEnabled: process.env.SMS_ENABLED !== "false",
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || "",
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || "",
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || "",
  twilioMessagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID || "",
  textbeltApiKey: process.env.TEXTBELT_API_KEY || "",
  textbeltApiUrl: process.env.TEXTBELT_API_URL || "https://textbelt.com/text",

  
};
