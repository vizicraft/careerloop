import { Router } from 'express';
import { getSupabase, isSupabaseConfigured } from '../db/db.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  let dbOk = false;
  if (isSupabaseConfigured()) {
    try {
      const { error } = await getSupabase().from('jobs').select('id').limit(1);
      dbOk = !error;
    } catch {
      dbOk = false;
    }
  }
  res.status(dbOk ? 200 : 503).json({
    ok: dbOk,
    service: 'careerloop',
    db: dbOk,
    time: new Date().toISOString(),
  });
});
