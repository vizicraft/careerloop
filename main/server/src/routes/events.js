import { Router } from 'express';
import { getSupabase, nowIso } from '../db/db.js';
import { parse, schemas } from '../utils/validate.js';
import { newId } from '../utils/auth.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';

export const eventsRouter = Router();

function mapEvent(row) {
  if (!row) return null;
  let tags = [];
  try {
    tags = Array.isArray(row.tags) ? row.tags : JSON.parse(row.tags || '[]');
  } catch {
    tags = [];
  }
  return { ...row, tags, is_active: !!row.is_active };
}

eventsRouter.get('/', async (req, res, next) => {
  try {
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    let query = getSupabase()
      .from('events')
      .select('*', { count: 'exact' })
      .eq('is_active', 1)
      .order('starts_at', { ascending: true })
      .range(offset, offset + limit - 1);

    if (qRaw) {
      const q = qRaw.slice(0, 100);
      query = query.or(`title.ilike.%${q}%,organizer.ilike.%${q}%,location.ilike.%${q}%,tags.ilike.%${q}%`);
    }

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);
    res.json({ items: (data || []).map(mapEvent), total: count ?? 0, limit, offset });
  } catch (e) {
    next(e);
  }
});

eventsRouter.get('/:id', async (req, res, next) => {
  try {
    const { data, error } = await getSupabase()
      .from('events')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const item = mapEvent(data);
    if (!item || !item.is_active) return res.status(404).json({ error: 'Event not found' });
    res.json({ item });
  } catch (e) {
    next(e);
  }
});

eventsRouter.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = parse(schemas.event, req.body);
    const item = {
      id: newId('evt'),
      ...body,
      ends_at: body.ends_at || null,
      tags: JSON.stringify(body.tags || []),
      is_active: body.is_active ? 1 : 0,
    };
    const { data, error } = await getSupabase().from('events').insert(item).select('*').single();
    if (error) throw new Error(error.message);
    audit(req, 'event.create', { id: item.id, title: item.title });
    res.status(201).json({ item: mapEvent(data) });
  } catch (e) {
    next(e);
  }
});

eventsRouter.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const sb = getSupabase();
    const { data: existing } = await sb.from('events').select('*').eq('id', req.params.id).maybeSingle();
    if (!existing) return res.status(404).json({ error: 'Event not found' });
    const body = parse(schemas.eventUpdate, req.body);
    const merged = { ...mapEvent(existing), ...body };
    const { data, error } = await sb
      .from('events')
      .update({
        title: merged.title,
        organizer: merged.organizer,
        location: merged.location,
        mode: merged.mode,
        starts_at: merged.starts_at,
        ends_at: merged.ends_at || null,
        description: merged.description,
        registration_url: merged.registration_url,
        tags: JSON.stringify(merged.tags || []),
        is_active: merged.is_active ? 1 : 0,
        updated_at: nowIso(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    res.json({ item: mapEvent(data) });
  } catch (e) {
    next(e);
  }
});

eventsRouter.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { data, error } = await getSupabase()
      .from('events')
      .delete()
      .eq('id', req.params.id)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return res.status(404).json({ error: 'Event not found' });
    audit(req, 'event.delete', { id: req.params.id });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});
