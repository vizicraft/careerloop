import { z } from "zod";

export class ValidationError extends Error {
  status = 400;
  issues: { path: string; message: string }[];
  constructor(issues: { path: string; message: string }[]) {
    super("Validation failed");
    this.issues = issues;
  }
}

export function parse<T>(schema: z.ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new ValidationError(
      result.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    );
  }
  return result.data;
}

export const schemas = {
  register: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(200).transform((v) => v.toLowerCase()),
    password: z.string().min(8).max(128),
  }),
  login: z.object({
    email: z.string().trim().email().max(200).transform((v) => v.toLowerCase()),
    password: z.string().min(1).max(128),
  }),
  contact: z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().max(200).transform((v) => v.toLowerCase()),
    message: z.string().trim().min(10).max(2000),
  }),
  job: z.object({
    title: z.string().trim().min(2).max(140),
    company: z.string().trim().min(2).max(120),
    location: z.string().trim().min(2).max(120),
    type: z.enum(["job", "internship"]),
    work_mode: z.enum(["onsite", "remote", "hybrid"]).default("onsite"),
    description: z.string().trim().min(10).max(5000),
    apply_url: z
      .string()
      .trim()
      .url()
      .max(500)
      .refine((v) => /^https?:\/\//i.test(v), {
        message: "URL must start with http:// or https://",
      }),
    tags: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
    is_active: z.boolean().default(true),
  }),
  event: z.object({
    title: z.string().trim().min(2).max(140),
    organizer: z.string().trim().min(2).max(120),
    location: z.string().trim().min(2).max(120),
    mode: z.enum(["online", "offline", "hybrid"]).default("online"),
    starts_at: z.string().trim().min(10).max(40),
    ends_at: z.string().trim().max(40).optional().nullable(),
    description: z.string().trim().min(10).max(5000),
    registration_url: z
      .string()
      .trim()
      .url()
      .max(500)
      .refine((v) => /^https?:\/\//i.test(v), {
        message: "URL must start with http:// or https://",
      }),
    tags: z.array(z.string().trim().min(1).max(30)).max(12).default([]),
    is_active: z.boolean().default(true),
  }),
};
