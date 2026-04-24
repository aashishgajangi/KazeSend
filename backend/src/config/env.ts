import dotenv from 'dotenv';
dotenv.config();

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '4501'),
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET!,
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET!,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',
  WHATSAPP_API_VERSION: process.env.WHATSAPP_API_VERSION || 'v25.0',
  WHATSAPP_API_BASE: process.env.WHATSAPP_API_BASE || 'https://graph.facebook.com',
  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:4502',
  UPLOAD_DIR: process.env.UPLOAD_DIR || '/var/www/kazesend/uploads',
  MAX_FILE_SIZE: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
  APP_URL: process.env.APP_URL || 'https://kazesend.com',
};
