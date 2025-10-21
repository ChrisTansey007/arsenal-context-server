import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { join } from 'path';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import { startServer } from '../src/index';
import type { Server } from 'http';
import type Database from 'better-sqlite3';

const TEST_DIR = join(__dirname, 'tmp-api-test');
const ARSENALS_DIR = join(TEST_DIR, 'arsenals');
const PACKS_DIR = join(ARSENALS_DIR, 'packs');

let server: Server;
let db: Database.Database;
const BASE_URL = 'http://127.0.0.1:4972';

beforeAll(async () => {
  // Create test directories
  mkdirSync(ARSENALS_DIR, { recursive: true });
  mkdirSync(PACKS_DIR, { recursive: true });

  // Create test Arsenal items
  writeFileSync(
    join(ARSENALS_DIR, 'test-memory.md'),
    `---
id: test-memory
type: memory
title: Test Memory
tags: [test, integration]
---

This is a test memory for integration testing.
`
  );

  writeFileSync(
    join(ARSENALS_DIR, 'test-prompt.md'),
    `---
id: test-prompt
type: prompt
title: Test Prompt
tags: [test]
vars:
  required: [name]
---

Hello \${name}!
`
  );

  // Create test pack
  writeFileSync(
    join(PACKS_DIR, 'test-pack.json'),
    JSON.stringify({
      description: 'Test pack for integration testing',
      include: ['test-memory'],
    })
  );

  // Start server
  const result = await startServer({
    bind: '127.0.0.1:4972',
    arsenalsDir: ARSENALS_DIR,
    authMode: 'dev',
    logLevel: 'error',
    dbPath: join(TEST_DIR, 'test.db'),
    indexWatch: false,
  });

  server = result.server;
  db = result.db;

  // Wait for server to be ready
  await new Promise((resolve) => setTimeout(resolve, 1000));
});

afterAll(async () => {
  await new Promise<void>((resolve) => {
    server.close(() => {
      db.close();
      rmSync(TEST_DIR, { recursive: true, force: true });
      resolve();
    });
  });
});

describe('API Integration Tests', () => {
  describe('GET /v1/health', () => {
    it('should return health status', async () => {
      const response = await fetch(`${BASE_URL}/v1/health`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.ok).toBe(true);
      expect(data).toHaveProperty('uptime');
      expect(data).toHaveProperty('version');
      expect(data.database).toBe(true);
      expect(data.filesystem).toBe(true);
    });
  });

  describe('GET /v1/search', () => {
    it('should search for items', async () => {
      const response = await fetch(`${BASE_URL}/v1/search?q=test`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('items');
      expect(Array.isArray(data.items)).toBe(true);
      expect(data).toHaveProperty('total');
      expect(data).toHaveProperty('limit');
      expect(data).toHaveProperty('offset');
    });

    it('should filter by type', async () => {
      const response = await fetch(`${BASE_URL}/v1/search?q=test&type=memory`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.items.length).toBeGreaterThan(0);
      expect(data.items.every((item: any) => item.type === 'memory')).toBe(true);
    });

    it('should filter by tag', async () => {
      const response = await fetch(`${BASE_URL}/v1/search?q=test&tag=integration`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.items.length).toBeGreaterThan(0);
      expect(
        data.items.every((item: any) => item.tags.includes('integration'))
      ).toBe(true);
    });

    it('should paginate results', async () => {
      const response = await fetch(`${BASE_URL}/v1/search?q=test&limit=1&offset=0`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.items.length).toBeLessThanOrEqual(1);
      expect(data.limit).toBe(1);
      expect(data.offset).toBe(0);
    });

    it('should return 400 for invalid parameters', async () => {
      const response = await fetch(`${BASE_URL}/v1/search?q=`); // Empty query
      expect(response.status).toBe(400);
    });
  });

  describe('GET /v1/items/:id', () => {
    it('should get item by ID', async () => {
      const response = await fetch(`${BASE_URL}/v1/items/test-memory`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.id).toBe('test-memory');
      expect(data.type).toBe('memory');
      expect(data.title).toBe('Test Memory');
      expect(data).toHaveProperty('body');
      expect(data).toHaveProperty('metadata');
      expect(data).toHaveProperty('tags');
      expect(data).toHaveProperty('modified');
      expect(data).toHaveProperty('path');
    });

    it('should return 404 for non-existent item', async () => {
      const response = await fetch(`${BASE_URL}/v1/items/nonexistent`);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data).toHaveProperty('error');
    });

    it('should return 400 for invalid ID', async () => {
      const response = await fetch(`${BASE_URL}/v1/items/invalid@id`);
      expect(response.status).toBe(400);
    });
  });

  describe('POST /v1/compose', () => {
    it('should compose multiple items', async () => {
      const response = await fetch(`${BASE_URL}/v1/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: ['test-memory'],
        }),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('body');
      expect(data).toHaveProperty('meta');
      expect(data.meta).toHaveProperty('idsResolved');
      expect(data.meta).toHaveProperty('varsApplied');
      expect(data.meta).toHaveProperty('truncated');
      expect(data.meta).toHaveProperty('tokenCount');
      expect(data.body).toContain('Test Memory');
    });

    it('should substitute variables', async () => {
      const response = await fetch(`${BASE_URL}/v1/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: ['test-prompt'],
          vars: { name: 'World' },
        }),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.body).toContain('Hello World!');
      expect(data.meta.varsApplied.name).toBe('World');
    });

    it('should truncate content with maxTokens', async () => {
      const response = await fetch(`${BASE_URL}/v1/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: ['test-memory'],
          maxTokens: 10,
        }),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.meta.truncated).toBe(true);
      expect(data.meta.tokenCount).toBeLessThanOrEqual(10);
    });

    it('should return 400 for missing required variables', async () => {
      const response = await fetch(`${BASE_URL}/v1/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: ['test-prompt'], // Requires 'name' variable
        }),
      });

      expect(response.status).toBe(400);
    });

    it('should return 400 for invalid request body', async () => {
      const response = await fetch(`${BASE_URL}/v1/compose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // Missing required 'ids' field
          vars: {},
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /v1/index/rebuild', () => {
    it('should trigger index rebuild', async () => {
      const response = await fetch(`${BASE_URL}/v1/index/rebuild`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full: true }),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('started');
      expect(data.full).toBe(true);
    });
  });

  describe('GET /v1/index/status', () => {
    it('should return index status', async () => {
      const response = await fetch(`${BASE_URL}/v1/index/status`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('totalItems');
      expect(data).toHaveProperty('itemsByType');
      expect(data).toHaveProperty('lastRebuild');
      expect(data).toHaveProperty('indexSize');
      expect(data).toHaveProperty('watchEnabled');
      expect(typeof data.totalItems).toBe('number');
    });
  });

  describe('GET /v1/packs', () => {
    it('should list all packs', async () => {
      const response = await fetch(`${BASE_URL}/v1/packs`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('packs');
      expect(Array.isArray(data.packs)).toBe(true);
      expect(data.packs.length).toBeGreaterThan(0);
      expect(data.packs[0]).toHaveProperty('name');
      expect(data.packs[0]).toHaveProperty('description');
      expect(data.packs[0]).toHaveProperty('itemCount');
    });
  });

  describe('POST /v1/packs/:name', () => {
    it('should render pack', async () => {
      const response = await fetch(`${BASE_URL}/v1/packs/test-pack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data).toHaveProperty('body');
      expect(data).toHaveProperty('meta');
      expect(data.meta.idsResolved).toContain('test-memory');
    });

    it('should render pack with custom variables', async () => {
      const response = await fetch(`${BASE_URL}/v1/packs/test-pack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vars: { custom: 'value' },
        }),
      });
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.meta.varsApplied.custom).toBe('value');
    });

    it('should return 404 for non-existent pack', async () => {
      const response = await fetch(`${BASE_URL}/v1/packs/nonexistent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      expect(response.status).toBe(404);
    });
  });
});
