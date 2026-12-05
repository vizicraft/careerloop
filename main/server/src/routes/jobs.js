import { Router } from 'express';
import { getSupabase, nowIso } from '../db/db.js';
import { parse, schemas } from '../utils/validate.js';
import { newId } from '../utils/auth.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { audit } from '../utils/audit.js';

export const jobsRouter = Router();

function mapJob(row) {
  if (!row) return null;
  let tags = [];
  try {
    tags = Array.isArray(row.tags) ? row.tags : JSON.parse(row.tags || '[]');
  } catch {
    tags = [];
  }
  return { ...row, tags, is_active: !!row.is_active };
}

jobsRouter.get('/', async (req, res, next) => {
  try {
    const type = req.query.type === 'job' || req.query.type === 'internship' ? req.query.type : null;
    const qRaw = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);

    let query = getSupabase()
      .from('jobs')
      .select('*', { count: 'exact' })
      .eq('is_active', 1)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (type) query = query.eq('type', type);
    if (qRaw) {
      const q = qRaw.slice(0, 100);
      query = query.or(`title.ilike.%${q}%,company.ilike.%${q}%,location.ilike.%${q}%,tags.ilike.%${q}%`);
    }

    const { data, count, error } = await query;
    if (error) throw new Error(error.message);
    res.json({ items: (data || []).map(mapJob), total: count ?? 0, limit, offset });
  } catch (e) {
    next(e);
  }
});

jobsRouter.get('/:id', async (req, res, next) => {
  try {
    const { data, error } = await getSupabase()
      .from('jobs')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    const item = mapJob(data);
    if (!item || !item.is_active) return res.status(404).json({ error: 'Job not found' });
    res.json({ item });
  } catch (e) {
    next(e);
  }
});

jobsRouter.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const body = parse(schemas.job, req.body);
    const item = {
      id: newId('job'),
      ...body,
      tags: JSON.stringify(body.tags || []),
      is_active: body.is_active ? 1 : 0,
    };
    const { data, error } = await getSupabase().from('jobs').insert(item).select('*').single();
    if (error) throw new Error(error.message);
    audit(req, 'job.create', { id: item.id, title: item.title });
    res.status(201).json({ item: mapJob(data) });
  } catch (e) {
    next(e);
  }
});

jobsRouter.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const sb = getSupabase();
    const { data: existing } = await sb.from('jobs').select('*').eq('id', req.params.id).maybeSingle();
    if (!existing) return res.status(404).json({ error: 'Job not found' });
    const body = parse(schemas.jobUpdate, req.body);
    const merged = { ...mapJob(existing), ...body };
    const { data, error } = await sb
      .from('jobs')
      .update({
        title: merged.title,
        company: merged.company,
        location: merged.location,
        type: merged.type,
        work_mode: merged.work_mode,
        description: merged.description,
        apply_url: merged.apply_url,
        tags: JSON.stringify(merged.tags || []),
        is_active: merged.is_active ? 1 : 0,
        updated_at: nowIso(),
      })
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    res.json({ item: mapJob(data) });
  } catch (e) {
    next(e);
  }
});

jobsRouter.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { data, error } = await getSupabase()
      .from('jobs')
      .delete()
      .eq('id', req.params.id)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return res.status(404).json({ error: 'Job not found' });
    audit(req, 'job.delete', { id: req.params.id });
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});
