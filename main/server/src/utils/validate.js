import { z } from 'zod';

export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map(i => ({ path: i.path.join('.'), message: i.message }));
    const err = new Error('Validation failed');
    err.status = 400;
    err.issues = issues;
    throw err;
  }
  return result.data;
}

export const schemas = {
  register: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(200).transform(v => v.toLowerCase()),
    password: z.string().min(8).max(128),
  }),
  login: z.object({
    email: z.string().trim().email().max(200).transform(v => v.toLowerCase()),
    password: z.string().min(1).max(128),
  }),
  job: z.object({
    title: z.string().trim().min(2).max(140),
    company: z.string().trim().min(2).max(120),
    location: z.string().trim().min(2).max(120),
    type: z.enum(['job', 'internship']),
    work_mode: z.enum(['onsite', 'remote', 'hybrid']).default('onsite'),
    description: z.string().trim().min(10).max(5000),
    apply_url: z.string().trim().url().max(500).refine(v => /^https?:\/\//i.test(v), { message: 'URL must start with http:// or https://' }),
    tags: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
    is_active: z.boolean().default(true),
  }),
  jobUpdate: z.object({
    title: z.string().trim().min(2).max(140).optional(),
    company: z.string().trim().min(2).max(120).optional(),
    location: z.string().trim().min(2).max(120).optional(),
    type: z.enum(['job', 'internship']).optional(),
    work_mode: z.enum(['onsite', 'remote', 'hybrid']).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    apply_url: z.string().trim().url().max(500).refine(v => /^https?:\/\//i.test(v), { message: 'URL must start with http:// or https://' }).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(12).optional(),
    is_active: z.boolean().optional(),
  }).refine(v => Object.keys(v).length > 0, { message: 'At least one field required' }),
  event: z.object({
    title: z.string().trim().min(2).max(140),
    organizer: z.string().trim().min(2).max(120),
    location: z.string().trim().min(2).max(120),
    mode: z.enum(['online', 'offline', 'hybrid']).default('online'),
    starts_at: z.string().trim().min(10).max(40),
    ends_at: z.string().trim().max(40).optional().nullable(),
    description: z.string().trim().min(10).max(5000),
    registration_url: z.string().trim().url().max(500).refine(v => /^https?:\/\//i.test(v), { message: 'URL must start with http:// or https://' }),
    tags: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
    is_active: z.boolean().default(true),
  }),
  eventUpdate: z.object({
    title: z.string().trim().min(2).max(140).optional(),
    organizer: z.string().trim().min(2).max(120).optional(),
    location: z.string().trim().min(2).max(120).optional(),
    mode: z.enum(['online', 'offline', 'hybrid']).optional(),
    starts_at: z.string().trim().min(10).max(40).optional(),
    ends_at: z.string().trim().max(40).optional().nullable(),
    description: z.string().trim().min(10).max(5000).optional(),
    registration_url: z.string().trim().url().max(500).refine(v => /^https?:\/\//i.test(v), { message: 'URL must start with http:// or https://' }).optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(12).optional(),
    is_active: z.boolean().optional(),
  }).refine(v => Object.keys(v).length > 0, { message: 'At least one field required' }),
};
