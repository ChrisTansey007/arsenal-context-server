import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';
import Database from 'better-sqlite3';
import { PackLoader } from '../src/packs/loader';
import { PackRenderer } from '../src/packs/renderer';
import { CompositionEngine } from '../src/compose/engine';
import { initializeSchema } from '../src/db/schema';

const TEST_DIR = join(__dirname, 'tmp-packs-test');
const PACKS_DIR = join(TEST_DIR, 'packs');
const TEST_DB = join(TEST_DIR, 'test.db');

let db: Database.Database;
let packLoader: PackLoader;
let compositionEngine: CompositionEngine;
let packRenderer: PackRenderer;

beforeEach(() => {
  mkdirSync(PACKS_DIR, { recursive: true });

  // Initialize database
  db = new Database(TEST_DB);
  initializeSchema(db);

  // Insert test items
  const stmt = db.prepare(`
    INSERT INTO items (id, type, title, tags, modified, path, body, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    'item1',
    'memory',
    'Item 1',
    '[]',
    '2025-10-20T12:00:00Z',
    'item1.md',
    'Content 1',
    '{}'
  );

  stmt.run(
    'item2',
    'rule',
    'Item 2',
    '[]',
    '2025-10-20T12:00:00Z',
    'item2.md',
    'Content 2',
    '{}'
  );

  // Initialize pack system
  packLoader = new PackLoader(PACKS_DIR);
  compositionEngine = new CompositionEngine(db);
  packRenderer = new PackRenderer(packLoader, compositionEngine);
});

afterEach(() => {
  db.close();
  rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('Pack Loader', () => {
  it('should load pack from JSON file', () => {
    const packDef = {
      name: 'test-pack',
      description: 'Test pack',
      include: ['item1', 'item2'],
      vars: { key: 'value' },
    };

    writeFileSync(join(PACKS_DIR, 'test-pack.json'), JSON.stringify(packDef));

    const pack = packLoader.loadPack('test-pack');

    expect(pack).toBeDefined();
    expect(pack?.name).toBe('test-pack');
    expect(pack?.description).toBe('Test pack');
    expect(pack?.include).toEqual(['item1', 'item2']);
    expect(pack?.vars).toEqual({ key: 'value' });
  });

  it('should cache loaded packs', () => {
    const packDef = {
      name: 'cached-pack',
      description: 'Cached pack',
      include: ['item1'],
    };

    writeFileSync(join(PACKS_DIR, 'cached-pack.json'), JSON.stringify(packDef));

    const pack1 = packLoader.loadPack('cached-pack');
    const pack2 = packLoader.getPack('cached-pack');

    expect(pack1).toBe(pack2); // Same reference
  });

  it('should return null for non-existent pack', () => {
    const pack = packLoader.loadPack('nonexistent');
    expect(pack).toBeNull();
  });

  it('should validate pack definition', () => {
    const invalidPack = {
      // Missing description and include
      name: 'invalid',
    };

    writeFileSync(join(PACKS_DIR, 'invalid.json'), JSON.stringify(invalidPack));

    const pack = packLoader.loadPack('invalid');
    expect(pack).toBeNull();
  });

  it('should load all packs from directory', () => {
    writeFileSync(
      join(PACKS_DIR, 'pack1.json'),
      JSON.stringify({
        description: 'Pack 1',
        include: ['item1'],
      })
    );

    writeFileSync(
      join(PACKS_DIR, 'pack2.json'),
      JSON.stringify({
        description: 'Pack 2',
        include: ['item2'],
      })
    );

    packLoader.loadAllPacks();

    const packs = packLoader.getAllPacks();
    expect(packs.length).toBe(2);
  });
});

describe('Pack Renderer', () => {
  beforeEach(() => {
    const packDef = {
      name: 'test-pack',
      description: 'Test pack',
      include: ['item1', 'item2'],
      vars: { default: 'value' },
    };

    writeFileSync(join(PACKS_DIR, 'test-pack.json'), JSON.stringify(packDef));
    packLoader.loadAllPacks();
  });

  it('should render pack with composition', () => {
    const result = packRenderer.renderPack('test-pack');

    expect(result.body).toContain('Item 1');
    expect(result.body).toContain('Item 2');
    expect(result.meta.idsResolved).toEqual(['item1', 'item2']);
  });

  it('should merge pack vars with provided vars', () => {
    const packWithVars = {
      name: 'var-pack',
      description: 'Pack with vars',
      include: ['item1'],
      vars: { packVar: 'packValue', overridable: 'default' },
    };

    writeFileSync(join(PACKS_DIR, 'var-pack.json'), JSON.stringify(packWithVars));
    packLoader.loadPack('var-pack');

    const result = packRenderer.renderPack('var-pack', { overridable: 'custom' });

    expect(result.meta.varsApplied.packVar).toBe('packValue');
    expect(result.meta.varsApplied.overridable).toBe('custom');
  });

  it('should respect maxTokens parameter', () => {
    const result = packRenderer.renderPack('test-pack', undefined, 10);

    expect(result.meta.tokenCount).toBeLessThanOrEqual(10);
    expect(result.meta.truncated).toBe(true);
  });

  it('should throw error for non-existent pack', () => {
    expect(() => {
      packRenderer.renderPack('nonexistent');
    }).toThrow('Pack not found: nonexistent');
  });

  it('should list all available packs', () => {
    const packs = packRenderer.listPacks();

    expect(packs.length).toBeGreaterThan(0);
    expect(packs[0]).toHaveProperty('name');
    expect(packs[0]).toHaveProperty('description');
    expect(packs[0]).toHaveProperty('itemCount');
  });
});
