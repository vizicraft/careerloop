import { getSupabase, isSupabaseConfigured } from '../db/db.js';
import { newId } from './auth.js';

export function audit(req, action, meta = {}) {
  if (!isSupabaseConfigured()) return;
  try {
    const ip = req.ip || req.headers['x-forwarded-for'] || null;
    const userId = req.user?.id || null;
    const safeMeta = { ...meta };
    for (const k of Object.keys(safeMeta)) {
      if (/password|secret|token|cookie|authorization/i.test(k)) safeMeta[k] = '[redacted]';
    }
    void getSupabase()
      .from('audit_log')
      .insert({
        id: newId('aud'),
        user_id: userId,
        action: String(action).slice(0, 100),
        meta: JSON.stringify(safeMeta).slice(0, 2000),
        ip: ip ? String(ip).slice(0, 100) : null,
      })
      .then(({ error }) => {
        if (error) console.error('audit log failed', error.message);
      });
  } catch (e) {
    console.error('audit log failed', e.message);
  }
}
