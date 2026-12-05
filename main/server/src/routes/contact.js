import { Router } from 'express';
import { z } from 'zod';
import { getSupabase } from '../db/db.js';
import { parse } from '../utils/validate.js';
import { newId } from '../utils/auth.js';

export const contactRouter = Router();

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(200).transform((v) => v.toLowerCase()),
  message: z.string().trim().min(10).max(2000),
});

contactRouter.post('/', async (req, res, next) => {
  try {
    const body = parse(schema, req.body);
    const { error } = await getSupabase()
      .from('contact_messages')
      .insert({
        id: newId('msg'),
        name: body.name,
        email: body.email,
        message: body.message,
      });
    if (error) throw new Error(error.message);
    res.status(201).json({ ok: true });
  } catch (e) {
    next(e);
  }
});
