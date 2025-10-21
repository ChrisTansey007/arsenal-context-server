import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { SearchEngine } from '../src/search/engine';
import { initializeSchema } from '../src/db/schema';
import { join } from 'path';
import { rmSync } from 'fs';

const TEST_DB = join(__dirname, 'tmp-search-test.db');

let db: Database.Database;
let searchEngine: SearchEngine;

beforeEach(() => {
  db = new Database(TEST_DB);
  initializeSchema(db);
  searchEngine = new SearchEngine(db);

  // Insert test data
  const stmt = db.prepare(`
    INSERT INTO items (id, type, title, tags, modified, path, body, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    'auth-basics',
    'memory',
    'Authentication Basics',
    JSON.stringify(['auth', 'security']),
    '2025-10-20T12:00:00Z',
    'memory/auth-basics.md',
    'Authentication is the process of verifying user identity using JWT tokens.',
    '{}'
  );

  stmt.run(
    'jwt-guide',
    'rule',
    'JWT Implementation Guide',
    JSON.stringify(['jwt', 'auth']),
    '2025-10-20T13:00:00Z',
    'rules/jwt-guide.md',
    'Always use secure JWT tokens with proper expiration times.',
    '{}'
  );

  stmt.run(
    'login-prompt',
    'prompt',
    'Login Form Prompt',
    JSON.stringify(['ui', 'login']),
    '2025-10-20T14:00:00Z',
    'prompts/login-prompt.md',
    'Create a login form with email and password fields.',
    '{}'
  );
});

afterEach(() => {
  db.close();
  rmSync(TEST_DB, { force: true });
  rmSync(TEST_DB + '-shm', { force: true });
  rmSync(TEST_DB + '-wal', { force: true });
});

describe('Search Engine', () => {
  it('should perform basic keyword search', () => {
    const result = searchEngine.search({
      q: 'authentication',
      limit: 10,
      offset: 0,
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].id).toBe('auth-basics');
    expect(result.total).toBeGreaterThan(0);
  });

  it('should filter by type', () => {
    const result = searchEngine.search({
      q: 'JWT',
      type: 'rule',
      limit: 10,
      offset: 0,
    });

    expect(result.items.length).toBe(1);
    expect(result.items[0].type).toBe('rule');
    expect(result.items[0].id).toBe('jwt-guide');
  });

  it('should filter by single tag', () => {
    const result = searchEngine.search({
      q: 'auth',
      tag: 'security',
      limit: 10,
      offset: 0,
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].tags).toContain('security');
  });

  it('should filter by multiple tags', () => {
    const result = searchEngine.search({
      q: 'auth',
      tag: ['auth', 'security'],
      limit: 10,
      offset: 0,
    });

    expect(result.items.length).toBeGreaterThan(0);
    const item = result.items.find((i) => i.id === 'auth-basics');
    expect(item).toBeDefined();
  });

  it('should paginate results', () => {
    const page1 = searchEngine.search({
      q: 'auth',
      limit: 1,
      offset: 0,
    });

    const page2 = searchEngine.search({
      q: 'auth',
      limit: 1,
      offset: 1,
    });

    expect(page1.items.length).toBe(1);
    expect(page2.items.length).toBeGreaterThan(0);
    expect(page1.items[0].id).not.toBe(page2.items[0].id);
  });

  it('should sort by modified date', () => {
    const result = searchEngine.search({
      q: 'auth',
      sort: 'modified',
      limit: 10,
      offset: 0,
    });

    expect(result.items.length).toBeGreaterThan(1);
    // Most recent first
    const first = new Date(result.items[0].modified);
    const second = new Date(result.items[1].modified);
    expect(first.getTime()).toBeGreaterThanOrEqual(second.getTime());
  });

  it('should extract snippet with context', () => {
    const result = searchEngine.search({
      q: 'JWT tokens',
      limit: 10,
      offset: 0,
    });

    expect(result.items.length).toBeGreaterThan(0);
    expect(result.items[0].snippet).toBeDefined();
    expect(result.items[0].snippet.length).toBeGreaterThan(0);
  });

  it('should cache search results', () => {
    const request = { q: 'authentication', limit: 10, offset: 0 };

    const result1 = searchEngine.search(request);
    const result2 = searchEngine.search(request);

    expect(result1).toEqual(result2);
  });

  it('should clear cache', () => {
    const request = { q: 'authentication', limit: 10, offset: 0 };

    searchEngine.search(request);
    searchEngine.clearCache();

    // Cache should be cleared, but results should still be the same
    const result = searchEngine.search(request);
    expect(result.items.length).toBeGreaterThan(0);
  });

  it('should return empty results for no matches', () => {
    const result = searchEngine.search({
      q: 'nonexistent',
      limit: 10,
      offset: 0,
    });

    expect(result.items.length).toBe(0);
    expect(result.total).toBe(0);
  });
});
