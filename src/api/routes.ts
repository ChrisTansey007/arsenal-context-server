import { Router, Request, Response } from 'express';
import Database from 'better-sqlite3';
import { SearchEngine } from '../search/engine';
import { CompositionEngine } from '../compose/engine';
import { IndexBuilder } from '../index/builder';
import { PackRenderer } from '../packs/renderer';
import { ArsenalItem, HealthResponse, IndexStatus } from '../types';
import {
  SearchRequestSchema,
  ComposeRequestSchema,
  ItemIdSchema,
  PackNameSchema,
} from '../config/schema';
import { getLogger } from '../utils/logger';

const logger = getLogger();
const startTime = Date.now();

/**
 * Create API routes
 */
export function createRoutes(
  db: Database.Database,
  searchEngine: SearchEngine,
  compositionEngine: CompositionEngine,
  indexBuilder: IndexBuilder,
  packRenderer: PackRenderer | null,
  arsenalsDir: string
): Router {
  const router = Router();

  // GET /v1/health
  router.get('/v1/health', (req: Request, res: Response) => {
    try {
      // Check database connectivity
      const dbCheck = db.prepare('SELECT 1').get();

      const health: HealthResponse = {
        ok: true,
        uptime: Math.floor((Date.now() - startTime) / 1000),
        version: '0.1.0',
        database: !!dbCheck,
        filesystem: true, // TODO: Check filesystem access
      };

      res.json(health);
    } catch (error) {
      logger.error({ error }, 'Health check failed');
      res.status(503).json({ ok: false, error: 'Service unavailable' });
    }
  });

  // GET /v1/search
  router.get('/v1/search', (req: Request, res: Response) => {
    const startTime = Date.now();

    try {
      // Parse and validate query parameters
      const searchRequest = SearchRequestSchema.parse({
        q: req.query.q,
        type: req.query.type,
        tag: req.query.tag,
        limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
        offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
        sort: req.query.sort,
      });

      // Execute search
      const result = searchEngine.search(searchRequest);

      const duration = Date.now() - startTime;
      logger.info({ query: req.query.q, count: result.items.length, duration }, 'Search complete');

      res.json(result);
    } catch (error: any) {
      logger.error({ error, query: req.query }, 'Search error');
      res.status(400).json({ error: error.message || 'Invalid search request' });
    }
  });

  // GET /v1/items/:id
  router.get('/v1/items/:id', (req: Request, res: Response) => {
    try {
      // Validate ID
      const id = ItemIdSchema.parse(req.params.id);

      // Fetch item
      const row = db.prepare('SELECT * FROM items WHERE id = ?').get(id) as any;

      if (!row) {
        return res.status(404).json({ error: 'Item not found' });
      }

      const item: ArsenalItem = {
        id: row.id,
        type: row.type,
        title: row.title,
        tags: JSON.parse(row.tags),
        modified: row.modified,
        path: row.path,
        body: row.body,
        metadata: JSON.parse(row.metadata),
      };

      res.json(item);
    } catch (error: any) {
      logger.error({ error, id: req.params.id }, 'Get item error');
      res.status(400).json({ error: error.message || 'Invalid item ID' });
    }
  });

  // POST /v1/compose
  router.post('/v1/compose', (req: Request, res: Response) => {
    const startTime = Date.now();

    try {
      // Validate request body
      const composeRequest = ComposeRequestSchema.parse(req.body);

      // Execute composition
      const result = compositionEngine.compose(composeRequest);

      const duration = Date.now() - startTime;
      logger.info(
        { ids: composeRequest.ids, tokenCount: result.meta.tokenCount, duration },
        'Compose complete'
      );

      res.json(result);
    } catch (error: any) {
      logger.error({ error, body: req.body }, 'Compose error');
      res.status(400).json({ error: error.message || 'Invalid compose request' });
    }
  });

  // POST /v1/index/rebuild
  router.post('/v1/index/rebuild', async (req: Request, res: Response) => {
    try {
      const full = req.body.full !== false; // Default to full rebuild

      logger.info({ full }, 'Triggering index rebuild');

      // Run rebuild asynchronously
      indexBuilder
        .fullRebuild()
        .then(() => {
          logger.info('Index rebuild complete');
          // Clear search cache
          searchEngine.clearCache();
        })
        .catch((error) => {
          logger.error({ error }, 'Index rebuild failed');
        });

      res.json({ status: 'started', full });
    } catch (error: any) {
      logger.error({ error }, 'Rebuild trigger error');
      res.status(500).json({ error: error.message || 'Failed to trigger rebuild' });
    }
  });

  // GET /v1/index/status
  router.get('/v1/index/status', (req: Request, res: Response) => {
    try {
      // Get total count
      const totalResult = db.prepare('SELECT COUNT(*) as count FROM items').get() as any;
      const totalItems = totalResult.count;

      // Get counts by type
      const typeRows = db
        .prepare('SELECT type, COUNT(*) as count FROM items GROUP BY type')
        .all() as any[];
      const itemsByType: any = {};
      for (const row of typeRows) {
        itemsByType[row.type] = row.count;
      }

      // Get last rebuild time
      const metaRow = db
        .prepare('SELECT value FROM metadata WHERE key = ?')
        .get('last_rebuild') as any;
      const lastRebuild = metaRow?.value || 'Never';

      // Get database size
      const dbSize = db.prepare("SELECT page_count * page_size as size FROM pragma_page_count(), pragma_page_size()").get() as any;

      const status: IndexStatus = {
        totalItems,
        itemsByType,
        lastRebuild,
        indexSize: dbSize?.size || 0,
        watchEnabled: true, // TODO: Get from config
      };

      res.json(status);
    } catch (error: any) {
      logger.error({ error }, 'Status error');
      res.status(500).json({ error: error.message || 'Failed to get status' });
    }
  });

  // GET /v1/packs - List all packs
  router.get('/v1/packs', (req: Request, res: Response) => {
    try {
      if (!packRenderer) {
        return res.status(503).json({ error: 'Pack system not available' });
      }

      const packs = packRenderer.listPacks();
      res.json({ packs });
    } catch (error: any) {
      logger.error({ error }, 'List packs error');
      res.status(500).json({ error: error.message || 'Failed to list packs' });
    }
  });

  // POST /v1/packs/:name - Render a pack
  router.post('/v1/packs/:name', (req: Request, res: Response) => {
    const startTime = Date.now();

    try {
      if (!packRenderer) {
        return res.status(503).json({ error: 'Pack system not available' });
      }

      // Validate pack name
      const packName = PackNameSchema.parse(req.params.name);

      // Parse request body
      const { vars, maxTokens } = req.body;

      // Render pack
      const result = packRenderer.renderPack(packName, vars, maxTokens);

      const duration = Date.now() - startTime;
      logger.info(
        { packName, tokenCount: result.meta.tokenCount, duration },
        'Pack rendered'
      );

      res.json(result);
    } catch (error: any) {
      logger.error({ error, packName: req.params.name }, 'Pack render error');
      res.status(error.message?.includes('not found') ? 404 : 400).json({
        error: error.message || 'Failed to render pack',
      });
    }
  });

  return router;
}
