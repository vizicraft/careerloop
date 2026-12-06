import { config } from '../config.js';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfGuard(req, res, next) {
  if (SAFE.has(req.method)) return next();
  // PayU hosted checkout posts back from secure.payu.in / test.payu.in and is verified by SHA-512 hash.
  if (req.path === '/wallet/payu/callback') return next();
  // Only enforce for cookie-authenticated browser flows; also generally safe for API.
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin) {
    // Non-browser clients may omit Origin; require JSON content-type for unsafe API calls.
    const ct = String(req.headers['content-type'] || '');
    if (ct.includes('application/json') || ct.includes('application/x-www-form-urlencoded')) return next();
    return res.status(403).json({ error: 'Forbidden' });
  }
  try {
    const u = new URL(origin);
    const allowed = new Set([host, `localhost:${config.port}`, `127.0.0.1:${config.port}`]);
    if (config.corsOrigin.length) {
      for (const o of config.corsOrigin) { try { allowed.add(new URL(o).host); } catch {} }
    }
    if (!allowed.has(u.host)) return res.status(403).json({ error: 'Invalid origin' });
    return next();
  } catch {
    return res.status(403).json({ error: 'Invalid origin' });
  }
}

export function noStore(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}
