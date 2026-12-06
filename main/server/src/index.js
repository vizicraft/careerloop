import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config, assertSafeConfig } from './config.js';
import { getSupabase, isSupabaseConfigured } from './db/db.js';
import { newId, hashPassword } from './utils/auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');

assertSafeConfig();
await seedAdmin().catch((e) => console.error('Admin seed failed', e));

const { optionalAuth } = await import('./middleware/auth.js');
const { authRouter } = await import('./routes/auth.js');
const { jobsRouter } = await import('./routes/jobs.js');
const { eventsRouter } = await import('./routes/events.js');
const { healthRouter } = await import('./routes/health.js');
const { contactRouter } = await import('./routes/contact.js');
const { walletRouter } = await import('./routes/wallet.js');
const { signHandoffToken } = await import('./utils/auth.js');
const { notFound, errorHandler } = await import('./middleware/errors.js');
const { csrfGuard, noStore } = await import('./middleware/security.js');

export const app = express();

if (config.trustProxy) app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "default-src": ["'self'"],
      "script-src": ["'self'"],
      "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
      "img-src": ["'self'", "data:", "blob:"],
      "media-src": ["'self'", "data:", "blob:"],
      "connect-src": ["'self'", "https://fonts.googleapis.com", "https://fonts.gstatic.com"],
      "frame-ancestors": ["'none'"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'", "https://secure.payu.in", "https://test.payu.in"],
    }
  },
  crossOriginEmbedderPolicy: false, // allow fonts/video; keep rest strict
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}));
app.use((_, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  next();
});

if (config.corsOrigin.length) {
  app.use(cors({ origin: config.corsOrigin, credentials: true }));
}

app.use(compression());
app.use(express.json({ limit: config.bodyLimit }));
app.use(express.urlencoded({ extended: false, limit: config.bodyLimit }));
app.use(cookieParser());
app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));

const apiLimiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later.' },
});
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many messages, please try again later.' },
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/contact', contactLimiter);

app.use(optionalAuth);
app.use('/api', csrfGuard);
app.use('/api/auth', noStore);

app.use('/api', healthRouter);
app.use('/api/contact', contactRouter);
app.use('/api/auth', authRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/events', eventsRouter);
app.use('/api/wallet', noStore, walletRouter);

// Interview redirect (server-side, passing a short-lived handoff token if signed in)
app.get(['/interview', '/interview.html'], (req, res) => {
  if (req.user) {
    const token = signHandoffToken(req.user);
    return res.redirect(302, `${config.interviewUrl}/?token=${encodeURIComponent(token)}`);
  }
  return res.redirect(302, '/login.html?next=/interview.html');
});

// Static files
app.use(express.static(publicDir, {
  extensions: ['html'],
  etag: true,
  lastModified: true,
  setHeaders(res, filePath) {
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    } else if (/\.(css|js|webp|png|jpg|jpeg|svg|mp4|woff2?)$/.test(filePath)) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    }
  }
}));

// SPA-ish fallback for unknown non-api routes
app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return notFound(req, res);
  return res.status(404).sendFile(path.join(publicDir, '404.html'), (err) => {
    if (err) res.status(404).type('text').send('Not found');
  });
});

app.use(errorHandler);

async function seedAdmin() {
  if (!isSupabaseConfigured()) return;
  const sb = getSupabase();
  const email = config.adminEmail.toLowerCase();
  const { data: existing } = await sb.from('users').select('id').eq('email', email).maybeSingle();
  if (existing) return;
  const passwordHash = await hashPassword(config.adminPassword);
  await sb.from('users').insert({
    id: newId('usr'),
    name: 'CareerLoop Admin',
    email,
    password_hash: passwordHash,
    role: 'admin',
  });
  console.log(`[seed] Admin user created: ${email}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const server = app.listen(config.port, config.host, () => {
    console.log(`CareerLoop running on http://${config.host}:${config.port} (${config.env})`);
  });

  const shutdown = (signal) => {
    console.log(`\n${signal} received, shutting down...`);
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
