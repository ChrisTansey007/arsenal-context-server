import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { join } from 'path';
import { mkdirSync, rmSync, writeFileSync } from 'fs';
import Database from 'better-sqlite3';
import { SearchEngine } from '../src/search/engine';
import { CompositionEngine } from '../src/compose/engine';
import { IndexBuilder } from '../src/index/builder';
import { initializeSchema } from '../src/db/schema';

const TEST_DIR = join(__dirname, 'tmp-perf-test');
const ARSENALS_DIR = join(TEST_DIR, 'arsenals');
const TEST_DB = join(TEST_DIR, 'perf.db');

let db: Database.Database;
let searchEngine: SearchEngine;
let compositionEngine: CompositionEngine;
let indexBuilder: IndexBuilder;

// Performance targets from checklist
const SEARCH_P95_TARGET = 150; // ms
const COMPOSE_P95_TARGET = 300; // ms
const REINDEX_TARGET = 30000; // ms (30s for 5k items)

beforeAll(async () => {
  mkdirSync(ARSENALS_DIR, { recursive: true });

  // Create test items (simulate realistic load)
  const itemTypes = ['memory', 'rule', 'prompt', 'workflow', 'script'];
  const tagOptions = ['auth', 'api', 'database', 'security', 'testing', 'deployment'];

  for (let i = 0; i < 1000; i++) {
    const type = itemTypes[i % itemTypes.length];
    const tags = [
      tagOptions[i % tagOptions.length],
      tagOptions[(i + 1) % tagOptions.length],
    ];

    const content = `---
id: item-${i}
type: ${type}
title: Test Item ${i}
tags: ${JSON.stringify(tags)}
---

# Test Item ${i}

This is test content for performance testing. It contains some text to simulate
real-world Arsenal items. Lorem ipsum dolor sit amet, consectetur adipiscing elit.
Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.

## Section 1

More content here to make the items more realistic in size.

## Section 2

Additional details and information that would typically be found in Arsenal items.
`;

    writeFileSync(join(ARSENALS_DIR, `item-${i}.md`), content);
  }

  // Initialize database
  db = new Database(TEST_DB);
  initializeSchema(db);

  // Initialize components
  indexBuilder = new IndexBuilder(db, ARSENALS_DIR);
  searchEngine = new SearchEngine(db);
  compositionEngine = new CompositionEngine(db);

  // Build index
  await indexBuilder.fullRebuild();
});

afterAll(() => {
  db.close();
  rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('Performance Benchmarks', () => {
  describe('Search Performance', () => {
    it('should meet P95 search latency target (≤150ms)', () => {
      const iterations = 100;
      const latencies: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const query = i % 2 === 0 ? 'test' : 'content';
        const start = Date.now();

        searchEngine.search({
          q: query,
          limit: 20,
          offset: 0,
        });

        const duration = Date.now() - start;
        latencies.push(duration);
      }

      // Calculate P95
      latencies.sort((a, b) => a - b);
      const p95Index = Math.floor(iterations * 0.95);
      const p95 = latencies[p95Index];

      console.log(`Search P95 latency: ${p95}ms (target: ≤${SEARCH_P95_TARGET}ms)`);
      expect(p95).toBeLessThanOrEqual(SEARCH_P95_TARGET);
    });

    it('should maintain performance with filters', () => {
      const iterations = 50;
      const latencies: number[] = [];

      for (let i = 0; i < iterations; i++) {
        const start = Date.now();

        searchEngine.search({
          q: 'test',
          type: 'memory',
          tag: 'auth',
          limit: 20,
          offset: 0,
        });

        const duration = Date.now() - start;
        latencies.push(duration);
      }

      latencies.sort((a, b) => a - b);
      const p95 = latencies[Math.floor(iterations * 0.95)];

      console.log(`Search with filters P95: ${p95}ms`);
      expect(p95).toBeLessThanOrEqual(SEARCH_P95_TARGET);
    });

    it('should handle high result counts efficiently', () => {
      const start = Date.now();

      const result = searchEngine.search({
        q: 'test',
        limit: 100,
        offset: 0,
      });

      const duration = Date.now() - start;

      console.log(`Search with 100 results: ${duration}ms`);
      expect(result.items.length).toBeGreaterThan(0);
      expect(duration).toBeLessThanOrEqual(SEARCH_P95_TARGET);
    });
  });

  describe('Composition Performance', () => {
    it('should meet P95 composition latency target (≤300ms)', () => {
      const iterations = 50;
      const latencies: number[] = [];

      // Use 10 items per composition as per checklist
      const ids = Array.from({ length: 10 }, (_, i) => `item-${i}`);

      for (let i = 0; i < iterations; i++) {
        const start = Date.now();

        compositionEngine.compose({
          ids,
        });

        const duration = Date.now() - start;
        latencies.push(duration);
      }

      latencies.sort((a, b) => a - b);
      const p95 = latencies[Math.floor(iterations * 0.95)];

      console.log(`Compose P95 latency: ${p95}ms (target: ≤${COMPOSE_P95_TARGET}ms)`);
      expect(p95).toBeLessThanOrEqual(COMPOSE_P95_TARGET);
    });

    it('should handle variable substitution efficiently', () => {
      const iterations = 30;
      const latencies: number[] = [];

      const ids = Array.from({ length: 5 }, (_, i) => `item-${i}`);
      const vars = { var1: 'value1', var2: 'value2', var3: 'value3' };

      for (let i = 0; i < iterations; i++) {
        const start = Date.now();

        compositionEngine.compose({ ids, vars });

        const duration = Date.now() - start;
        latencies.push(duration);
      }

      latencies.sort((a, b) => a - b);
      const p95 = latencies[Math.floor(iterations * 0.95)];

      console.log(`Compose with variables P95: ${p95}ms`);
      expect(p95).toBeLessThanOrEqual(COMPOSE_P95_TARGET);
    });
  });

  describe('Index Building Performance', () => {
    it('should complete full rebuild within target time', async () => {
      const start = Date.now();

      await indexBuilder.fullRebuild();

      const duration = Date.now() - start;
      const itemCount = db.prepare('SELECT COUNT(*) as count FROM items').get() as any;

      console.log(
        `Full rebuild: ${duration}ms for ${itemCount.count} items (target: ≤${REINDEX_TARGET}ms for 5k items)`
      );

      // Adjust target based on item count
      const adjustedTarget = (REINDEX_TARGET * itemCount.count) / 5000;
      expect(duration).toBeLessThanOrEqual(adjustedTarget);
    }, 60000); // 60s timeout

    it('should handle incremental updates quickly', async () => {
      const testFile = join(ARSENALS_DIR, 'new-item.md');
      writeFileSync(
        testFile,
        `---
id: new-item
type: memory
title: New Item
---
Content`
      );

      const start = Date.now();

      await indexBuilder.incrementalUpdate(testFile);

      const duration = Date.now() - start;

      console.log(`Incremental update: ${duration}ms`);
      expect(duration).toBeLessThanOrEqual(100); // Should be very fast
    });
  });

  describe('Cache Performance', () => {
    it('should benefit from search caching', () => {
      const query = { q: 'cache-test', limit: 20, offset: 0 };

      // First search (uncached)
      const start1 = Date.now();
      searchEngine.search(query);
      const duration1 = Date.now() - start1;

      // Second search (cached)
      const start2 = Date.now();
      searchEngine.search(query);
      const duration2 = Date.now() - start2;

      console.log(`Uncached: ${duration1}ms, Cached: ${duration2}ms`);
      expect(duration2).toBeLessThan(duration1);
    });

    it('should invalidate cache correctly', () => {
      const query = { q: 'test', limit: 20, offset: 0 };

      // Cache the query
      searchEngine.search(query);

      // Clear cache
      searchEngine.clearCache();

      // Search again (should not use cache)
      const start = Date.now();
      searchEngine.search(query);
      const duration = Date.now() - start;

      // Should still be within performance target
      expect(duration).toBeLessThanOrEqual(SEARCH_P95_TARGET);
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle multiple concurrent searches', async () => {
      const concurrentSearches = 10;
      const promises: Promise<any>[] = [];

      const start = Date.now();

      for (let i = 0; i < concurrentSearches; i++) {
        promises.push(
          Promise.resolve(
            searchEngine.search({
              q: `test-${i}`,
              limit: 20,
              offset: 0,
            })
          )
        );
      }

      await Promise.all(promises);

      const duration = Date.now() - start;
      const avgDuration = duration / concurrentSearches;

      console.log(`${concurrentSearches} concurrent searches: ${duration}ms total, ${avgDuration}ms average`);
      expect(avgDuration).toBeLessThanOrEqual(SEARCH_P95_TARGET);
    });
  });

  describe('Memory Usage', () => {
    it('should not leak memory during repeated operations', () => {
      const initialMemory = process.memoryUsage().heapUsed;

      // Perform many operations
      for (let i = 0; i < 1000; i++) {
        searchEngine.search({ q: 'test', limit: 20, offset: 0 });
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = (finalMemory - initialMemory) / 1024 / 1024; // MB

      console.log(`Memory increase after 1000 operations: ${memoryIncrease.toFixed(2)}MB`);

      // Memory increase should be reasonable (< 50MB for 1000 operations)
      expect(memoryIncrease).toBeLessThan(50);
    });
  });
});
