import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import Database from 'better-sqlite3';
import { CompositionEngine } from '../src/compose/engine';
import { initializeSchema } from '../src/db/schema';
import { join } from 'path';
import { rmSync } from 'fs';

const TEST_DB = join(__dirname, 'tmp-compose-test.db');

let db: Database.Database;
let compositionEngine: CompositionEngine;

beforeEach(() => {
  db = new Database(TEST_DB);
  initializeSchema(db);
  compositionEngine = new CompositionEngine(db);

  // Insert test items
  const stmt = db.prepare(`
    INSERT INTO items (id, type, title, tags, modified, path, body, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    'memory1',
    'memory',
    'Memory 1',
    '[]',
    '2025-10-20T12:00:00Z',
    'memory1.md',
    'This is memory 1',
    '{}'
  );

  stmt.run(
    'rule1',
    'rule',
    'Rule 1',
    '[]',
    '2025-10-20T12:00:00Z',
    'rule1.md',
    'This is rule 1',
    '{}'
  );

  stmt.run(
    'prompt1',
    'prompt',
    'Prompt 1',
    '[]',
    '2025-10-20T12:00:00Z',
    'prompt1.md',
    'Create a ${framework} app',
    JSON.stringify({ vars: { required: ['framework'] } })
  );

  stmt.run(
    'workflow1',
    'workflow',
    'Workflow 1',
    '[]',
    '2025-10-20T12:00:00Z',
    'workflow1.md',
    'This is workflow 1',
    JSON.stringify({ merge: ['memory1', 'rule1'] })
  );
});

afterEach(() => {
  db.close();
  rmSync(TEST_DB, { force: true });
  rmSync(TEST_DB + '-shm', { force: true });
  rmSync(TEST_DB + '-wal', { force: true });
});

describe('Composition Engine', () => {
  it('should compose single item', () => {
    const result = compositionEngine.compose({
      ids: ['memory1'],
    });

    expect(result.body).toContain('Memory 1');
    expect(result.body).toContain('This is memory 1');
    expect(result.meta.idsResolved).toEqual(['memory1']);
    expect(result.meta.truncated).toBe(false);
  });

  it('should compose multiple items', () => {
    const result = compositionEngine.compose({
      ids: ['memory1', 'rule1'],
    });

    expect(result.body).toContain('Memory 1');
    expect(result.body).toContain('Rule 1');
    expect(result.meta.idsResolved).toEqual(['memory1', 'rule1']);
  });

  it('should resolve dependencies', () => {
    // Insert merge dependency
    db.prepare('INSERT INTO merges (parent_id, child_id) VALUES (?, ?)').run(
      'workflow1',
      'memory1'
    );
    db.prepare('INSERT INTO merges (parent_id, child_id) VALUES (?, ?)').run(
      'workflow1',
      'rule1'
    );

    const result = compositionEngine.compose({
      ids: ['workflow1'],
    });

    // Should include dependencies
    expect(result.meta.idsResolved).toContain('memory1');
    expect(result.meta.idsResolved).toContain('rule1');
    expect(result.meta.idsResolved).toContain('workflow1');
  });

  it('should sort items by type order', () => {
    const result = compositionEngine.compose({
      ids: ['prompt1', 'rule1', 'memory1'],
      vars: { framework: 'React' },
    });

    // Order should be: memory -> rule -> prompt
    expect(result.meta.idsResolved[0]).toBe('memory1');
    expect(result.meta.idsResolved[1]).toBe('rule1');
    expect(result.meta.idsResolved[2]).toBe('prompt1');
  });

  it('should substitute variables', () => {
    const result = compositionEngine.compose({
      ids: ['prompt1'],
      vars: { framework: 'React' },
    });

    expect(result.body).toContain('Create a React app');
    expect(result.body).not.toContain('${framework}');
    expect(result.meta.varsApplied.framework).toBe('React');
  });

  it('should throw error for missing required variables', () => {
    expect(() => {
      compositionEngine.compose({
        ids: ['prompt1'],
        // Missing required 'framework' variable
      });
    }).toThrow('Required variable missing: framework');
  });

  it('should estimate token count', () => {
    const result = compositionEngine.compose({
      ids: ['memory1'],
    });

    expect(result.meta.tokenCount).toBeGreaterThan(0);
    // Rough estimate: 4 chars per token
    const expectedTokens = Math.ceil(result.body.length / 4);
    expect(result.meta.tokenCount).toBeCloseTo(expectedTokens, -1);
  });

  it('should truncate content if exceeds maxTokens', () => {
    const result = compositionEngine.compose({
      ids: ['memory1', 'rule1'],
      maxTokens: 10, // Very small limit
    });

    expect(result.meta.truncated).toBe(true);
    expect(result.meta.tokenCount).toBeLessThanOrEqual(10);
    expect(result.body).toContain('truncated');
  });

  it('should not truncate if within maxTokens', () => {
    const result = compositionEngine.compose({
      ids: ['memory1'],
      maxTokens: 10000, // Large limit
    });

    expect(result.meta.truncated).toBe(false);
  });

  it('should detect circular dependencies', () => {
    // Create circular dependency: A -> B -> C -> A
    const stmtItem = db.prepare(`
      INSERT INTO items (id, type, title, tags, modified, path, body, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    stmtItem.run('itemA', 'memory', 'A', '[]', '2025-10-20T12:00:00Z', 'a.md', 'A', '{}');
    stmtItem.run('itemB', 'memory', 'B', '[]', '2025-10-20T12:00:00Z', 'b.md', 'B', '{}');
    stmtItem.run('itemC', 'memory', 'C', '[]', '2025-10-20T12:00:00Z', 'c.md', 'C', '{}');

    const stmtMerge = db.prepare('INSERT INTO merges (parent_id, child_id) VALUES (?, ?)');
    stmtMerge.run('itemA', 'itemB');
    stmtMerge.run('itemB', 'itemC');
    stmtMerge.run('itemC', 'itemA'); // Circular!

    expect(() => {
      compositionEngine.compose({ ids: ['itemA'] });
    }).toThrow('Circular dependency');
  });

  it('should handle missing items gracefully', () => {
    const result = compositionEngine.compose({
      ids: ['memory1', 'nonexistent'],
    });

    // Should compose available items
    expect(result.body).toContain('Memory 1');
    expect(result.meta.idsResolved).toContain('memory1');
  });
});
