import Database from 'better-sqlite3';
import { readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import { parseArsenalItem } from '../core/parser';
import { ArsenalItem } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger();

/**
 * Build or rebuild the index
 */
export class IndexBuilder {
  constructor(
    private db: Database.Database,
    private arsenalsDir: string
  ) {}

  /**
   * Perform full index rebuild
   */
  async fullRebuild(): Promise<void> {
    logger.info('Starting full index rebuild');
    const startTime = Date.now();

    // Clear existing items
    this.db.prepare('DELETE FROM items').run();
    this.db.prepare('DELETE FROM merges').run();

    // Scan and index all files
    const items = this.scanDirectory(this.arsenalsDir);
    this.insertItems(items);
    this.buildMergeDependencies(items);

    // Update metadata
    this.db
      .prepare('INSERT OR REPLACE INTO metadata (key, value) VALUES (?, ?)')
      .run('last_rebuild', new Date().toISOString());

    const duration = Date.now() - startTime;
    logger.info({ itemCount: items.length, duration }, 'Index rebuild complete');
  }

  /**
   * Perform incremental update for a single file
   */
  async incrementalUpdate(filePath: string): Promise<void> {
    logger.debug({ filePath }, 'Incremental update');

    const item = parseArsenalItem(filePath);
    if (!item) {
      // If parsing failed, try to delete the item
      const relPath = relative(this.arsenalsDir, filePath);
      this.db.prepare('DELETE FROM items WHERE path = ?').run(relPath);
      return;
    }

    // Upsert item
    this.insertItems([item]);

    // Update merge dependencies
    this.buildMergeDependencies([item]);
  }

  /**
   * Delete item from index
   */
  async deleteItem(filePath: string): Promise<void> {
    logger.debug({ filePath }, 'Deleting item');
    const relPath = relative(this.arsenalsDir, filePath);
    this.db.prepare('DELETE FROM items WHERE path = ?').run(relPath);
  }

  /**
   * Scan directory recursively for Arsenal files
   */
  private scanDirectory(dir: string, items: ArsenalItem[] = []): ArsenalItem[] {
    const entries = readdirSync(dir);

    for (const entry of entries) {
      const fullPath = join(dir, entry);
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        // Skip node_modules, .git, etc.
        if (!entry.startsWith('.') && entry !== 'node_modules') {
          this.scanDirectory(fullPath, items);
        }
      } else if (stat.isFile()) {
        // Parse file if it's a supported type
        const ext = entry.split('.').pop()?.toLowerCase();
        if (['md', 'sh', 'bash', 'py', 'js', 'ts'].includes(ext || '')) {
          const item = parseArsenalItem(fullPath);
          if (item) {
            items.push(item);
          }
        }
      }
    }

    return items;
  }

  /**
   * Insert items into database
   */
  private insertItems(items: ArsenalItem[]): void {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO items (id, type, title, tags, modified, path, body, metadata)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insert = this.db.transaction((items: ArsenalItem[]) => {
      for (const item of items) {
        const relPath = relative(this.arsenalsDir, item.path);
        stmt.run(
          item.id,
          item.type,
          item.title,
          JSON.stringify(item.tags),
          item.modified,
          relPath,
          item.body,
          JSON.stringify(item.metadata)
        );
      }
    });

    insert(items);
  }

  /**
   * Build merge dependency graph
   */
  private buildMergeDependencies(items: ArsenalItem[]): void {
    const deleteStmt = this.db.prepare('DELETE FROM merges WHERE parent_id = ?');
    const insertStmt = this.db.prepare('INSERT OR IGNORE INTO merges (parent_id, child_id) VALUES (?, ?)');

    const buildDeps = this.db.transaction((items: ArsenalItem[]) => {
      for (const item of items) {
        // Clear existing dependencies
        deleteStmt.run(item.id);

        // Add new dependencies
        if (item.metadata.merge && Array.isArray(item.metadata.merge)) {
          for (const childId of item.metadata.merge) {
            insertStmt.run(item.id, childId);
          }
        }
      }
    });

    buildDeps(items);
  }
}
