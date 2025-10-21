import { z } from 'zod';

// Configuration Schema
export const ConfigSchema = z.object({
  bind: z.string().default('127.0.0.1:4971'),
  arsenalsDir: z.string(),
  authMode: z.enum(['dev', 'token', 'rbac']).default('dev'),
  authToken: z.string().optional(),
  indexWatch: z.boolean().default(true),
  vectorEnabled: z.boolean().default(false),
  logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  cacheSize: z.number().default(100), // MB
  dbPath: z.string().optional(),
  rateLimit: z.number().default(100), // requests per minute
});

// Search Request Schema
export const SearchRequestSchema = z.object({
  q: z.string(),
  type: z.enum(['memory', 'rule', 'prompt', 'workflow', 'script']).optional(),
  tag: z.union([z.string(), z.array(z.string())]).optional(),
  limit: z.number().min(1).max(100).default(20),
  offset: z.number().min(0).default(0),
  sort: z.enum(['relevance', 'modified', 'title']).default('relevance'),
});

// Compose Request Schema
export const ComposeRequestSchema = z.object({
  ids: z.array(z.string()).min(1),
  vars: z.record(z.string()).optional(),
  maxTokens: z.number().min(100).max(100000).optional(),
  summarize: z.boolean().default(false),
});

// Pack Name Schema
export const PackNameSchema = z.string().regex(/^[a-zA-Z0-9\-_]+$/);

// Item ID Schema
export const ItemIdSchema = z.string().regex(/^[a-zA-Z0-9\-._]+$/);
