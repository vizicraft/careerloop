import 'dotenv/config';

const env = process.env;

export const config = {
  env: env.NODE_ENV || 'development',
  port: Number(env.PORT || 3000),
  host: env.HOST || '0.0.0.0',
  trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',
  corsOrigin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(',').map(s => s.trim()).filter(Boolean) : [],
  jwtSecret: env.JWT_SECRET || 'dev-only-change-me-please-use-a-long-random-secret-32+',
  jwtExpiresIn: env.JWT_EXPIRES_IN || '7d',
  cookieName: env.COOKIE_NAME || 'cl_session',
  cookieDomain: env.COOKIE_DOMAIN || '',
  cookieSecure: env.COOKIE_SECURE === 'true' ? true : env.COOKIE_SECURE === 'false' ? false : (env.NODE_ENV === 'production'),
  payuKey: env.PAYU_KEY || '',
  payuSalt: env.PAYU_SALT || '',
  payuMode: env.PAYU_MODE || 'live',
  payuBaseUrl: (env.PAYU_MODE || 'live') === 'test' ? 'https://test.payu.in/_payment' : 'https://secure.payu.in/_payment',
  usdToInrRate: Number(env.USD_TO_INR_RATE || 85),
  appBaseUrl: (env.APP_BASE_URL || '').replace(/\/+$/, ''),
  interviewUrl: (env.INTERVIEW_APP_URL || 'https://interview.careerloop.co.in').replace(/\/+$/, ''),
  dbPath: env.DATABASE_PATH || './data/careerloop.db',
  adminEmail: env.ADMIN_EMAIL || 'admin@careerloop.co.in',
  adminPassword: env.ADMIN_PASSWORD || 'ChangeMeNow!123',
  rateLimitWindowMs: Number(env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000),
  rateLimitMax: Number(env.RATE_LIMIT_MAX || 300),
  authRateLimitMax: Number(env.AUTH_RATE_LIMIT_MAX || 20),
  bodyLimit: env.BODY_LIMIT || '100kb',
};

export function assertSafeConfig() {
  if (config.env === 'production') {
    if (!env.JWT_SECRET || config.jwtSecret.includes('dev-only-change-me')) {
      throw new Error('JWT_SECRET must be set to a strong random value in production');
    }
    if (config.jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters');
    }
    if (!env.ADMIN_PASSWORD || config.adminPassword === 'ChangeMeNow!123') {
      throw new Error('ADMIN_PASSWORD must be set to a strong value in production');
    }
    if (!config.cookieSecure) {
      console.warn('[warn] COOKIE_SECURE is false in production; enable HTTPS and set COOKIE_SECURE=true');
    }
  }
}
