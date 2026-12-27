import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

export const config = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  jwtSecret:
    process.env.JWT_SECRET ||
    (isProd
      ? (() => {
          console.warn('[config] JWT_SECRET not set in production! Using ephemeral secret — set JWT_SECRET env var.');
          return 'krikbuzz-ephemeral-secret-' + Math.random().toString(36).slice(2);
        })()
      : 'krikbuzz-dev-secret-change-in-production-32chars'),
  jwtExpiresIn: '7d',
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  pgSsl: process.env.PG_SSL !== 'false',
  sqlitePath: process.env.SQLITE_PATH?.trim() || path.resolve(process.cwd(), 'data', 'krikbuzz.db'),
  admin: {
    email: (process.env.ADMIN_EMAIL || 'admin@krikbuzz.live').toLowerCase(),
    password: process.env.ADMIN_PASSWORD || 'AdminPass123!',
    name: process.env.ADMIN_NAME || 'Match Admin',
  },
  demoFan: {
    email: (process.env.DEMO_FAN_EMAIL || 'fan@krikbuzz.live').toLowerCase(),
    password: process.env.DEMO_FAN_PASSWORD || 'FanPass123!',
    name: process.env.DEMO_FAN_NAME || 'Rohit Fan',
  },
  simulator: {
    enabled: process.env.SIMULATOR_ENABLED !== 'false',
    intervalMs: Math.max(500, Number(process.env.SIMULATOR_INTERVAL_MS) || 2800),
    inningsBreakMs: Math.max(1000, Number(process.env.SIMULATOR_INNINGS_BREAK_MS) || 8000),
    matchBreakMs: Math.max(1000, Number(process.env.SIMULATOR_MATCH_BREAK_MS) || 12000),
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY?.trim() || '',
    model: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
    // Keep the free project quota for user-initiated match questions by default.
    background: process.env.GEMINI_BACKGROUND === 'true',
    timeoutMs: 12000,
  },
  cricketApi: {
    // Free tier key from https://cricketdata.org (formerly CricAPI)
    apiKey: process.env.CRICKET_API_KEY?.trim() || '',
    baseUrl: (process.env.CRICKET_API_BASE_URL?.trim() || 'https://api.cricapi.com/v1').replace(/\/$/, ''),
    cacheTtlMs: Math.max(30_000, Number(process.env.CRICKET_API_CACHE_MS) || 180_000),
    timeoutMs: 8000,
  },
  redisUrl: process.env.REDIS_URL?.trim() || '',
  vapid: {
    publicKey: process.env.VAPID_PUBLIC_KEY?.trim() || '',
    privateKey: process.env.VAPID_PRIVATE_KEY?.trim() || '',
    subject: process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@krikbuzz.live',
  },
};
