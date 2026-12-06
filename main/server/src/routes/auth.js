import { Router } from 'express';
import { getSupabase } from '../db/db.js';
import { parse, schemas } from '../utils/validate.js';
import { newId, hashPassword, verifyPassword, signToken, cookieOptions, safeUser } from '../utils/auth.js';
import { requireAuth } from '../middleware/auth.js';
import { config } from '../config.js';
import { audit } from '../utils/audit.js';

export const authRouter = Router();

const DUMMY_HASH = '$2a$12$SY.Mdb1y3ZbPDuz5ZOEVk.FW5UcXhqlfv33sjJVe9zS8KltLiExDe';

const ALLOWED_EMAIL_PROVIDERS = new Set([
  'gmail.com',
  'googlemail.com',
  'hotmail.com',
  'outlook.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.co.uk',
  'ymail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'zoho.com',
  'zohomail.in',
  'aol.com',
  'gmx.com',
  'mail.com',
  'rediffmail.com',
  'fastmail.com',
]);

authRouter.post('/register', async (req, res, next) => {
  try {
    const body = parse(schemas.register, req.body);
    const domain = body.email.split('@')[1]?.toLowerCase() || '';
    if (!ALLOWED_EMAIL_PROVIDERS.has(domain)) {
      audit(req, 'auth.register.blocked_provider', { domain });
      return res.status(400).json({
        error: 'This mail provider is not allowed. Please use a common email provider like Gmail, Hotmail, Outlook, Yahoo, or iCloud.',
      });
    }
    const sb = getSupabase();
    const { data: existing } = await sb
      .from('users')
      .select('id')
      .eq('email', body.email)
      .maybeSingle();
    if (existing) return res.status(409).json({ error: 'An account with this email already exists' });

    const id = newId('usr');
    const passwordHash = await hashPassword(body.password);
    const { data: user, error } = await sb
      .from('users')
      .insert({
        id,
        name: body.name,
        email: body.email,
        password_hash: passwordHash,
        role: 'user',
      })
      .select('id, name, email, role, created_at, updated_at')
      .single();
    if (error || !user) throw new Error(error?.message || 'Could not create user');

    const token = signToken(user);
    res.cookie(config.cookieName, token, cookieOptions());
    audit(req, 'auth.register', { email: body.email });
    res.status(201).json({ user: safeUser(user) });
  } catch (e) {
    next(e);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const body = parse(schemas.login, req.body);
    const { data: user } = await getSupabase()
      .from('users')
      .select('*')
      .eq('email', body.email)
      .maybeSingle();

    const hash = user?.password_hash || DUMMY_HASH;
    const ok = await verifyPassword(body.password, hash);
    if (!user || !ok) {
      audit(req, 'auth.login.failure', { email: body.email });
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = signToken(user);
    res.cookie(config.cookieName, token, cookieOptions());
    audit(req, 'auth.login.success', { email: user.email, userId: user.id });
    res.json({ user: safeUser(user) });
  } catch (e) {
    next(e);
  }
});

authRouter.post('/logout', (req, res) => {
  audit(req, 'auth.logout', {});
  res.clearCookie(config.cookieName, { ...cookieOptions(), maxAge: 0 });
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
