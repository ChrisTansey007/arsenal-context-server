import Database from 'better-sqlite3';

/**
 * Initialize database schema
 */
export function initializeSchema(db: Database.Database): void {
  // Create items table
  db.exec(`
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      tags TEXT NOT NULL, -- JSON array
      modified TEXT NOT NULL,
      path TEXT NOT NULL,
      body TEXT NOT NULL,
      metadata TEXT NOT NULL -- JSON object
    );
  `);

  // Create FTS5 full-text search index
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS items_fts USING fts5(
      id,
      title,
      tags,
      body,
      content='items',
      content_rowid='rowid'
    );
  `);

  // Create FTS5 triggers to keep index in sync
  db.exec(`
    CREATE TRIGGER IF NOT EXISTS items_ai AFTER INSERT ON items BEGIN
      INSERT INTO items_fts(rowid, id, title, tags, body)
      VALUES (new.rowid, new.id, new.title, new.tags, new.body);
    END;
  `);

  db.exec(`
    CREATE TRIGGER IF NOT EXISTS items_ad AFTER DELETE ON items BEGIN
      DELETE FROM items_fts WHERE rowid = old.rowid;
    END;
  `);

  db.exec(`
    CREATE TRIGGER IF NOT EXISTS items_au AFTER UPDATE ON items BEGIN
      UPDATE items_fts SET id=new.id, title=new.title, tags=new.tags, body=new.body
      WHERE rowid=new.rowid;
    END;
  `);

  // Create merges table for dependency tracking
  db.exec(`
    CREATE TABLE IF NOT EXISTS merges (
      parent_id TEXT NOT NULL,
      child_id TEXT NOT NULL,
      PRIMARY KEY (parent_id, child_id),
      FOREIGN KEY (parent_id) REFERENCES items(id) ON DELETE CASCADE,
      FOREIGN KEY (child_id) REFERENCES items(id) ON DELETE CASCADE
    );
  `);

  // Create packs table
  db.exec(`
    CREATE TABLE IF NOT EXISTS packs (
      name TEXT PRIMARY KEY,
      description TEXT NOT NULL,
      include TEXT NOT NULL, -- JSON array of item IDs
      vars TEXT -- JSON object of default variables
    );
  `);

  // Create indexes for common queries
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_items_type ON items(type);
    CREATE INDEX IF NOT EXISTS idx_items_modified ON items(modified DESC);
  `);

  // Create metadata table for index status
  db.exec(`
    CREATE TABLE IF NOT EXISTS metadata (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

/**
 * Get database connection with optimizations
 */
export function getDatabase(dbPath: string): Database.Database {
  const db = new Database(dbPath);

  // Performance optimizations
  db.pragma('journal_mode = WAL');
  db.pragma('synchronous = NORMAL');
  db.pragma('cache_size = -64000'); // 64MB cache
  db.pragma('temp_store = MEMORY');

  return db;
}
