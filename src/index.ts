import express from 'express';
import { join } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { loadConfig } from './config/loader';
import { initializeLogger, getLogger } from './utils/logger';
import { getDatabase, initializeSchema } from './db/schema';
import { IndexBuilder } from './index/builder';
import { FileWatcher } from './index/watcher';
import { SearchEngine } from './search/engine';
import { CompositionEngine } from './compose/engine';
import { PackLoader } from './packs/loader';
import { PackRenderer } from './packs/renderer';
import { createRoutes } from './api/routes';
import {
  authMiddleware,
  requestLogger,
  rateLimiter,
  errorHandler,
  securityHeaders,
} from './api/middleware';
import { ACSConfig } from './types';

/**
 * Start Arsenal Context Server
 */
export async function startServer(cliConfig: Partial<ACSConfig> = {}) {
  // Load configuration
  const config = loadConfig(cliConfig);

  // Initialize logger
  initializeLogger(config);
  const logger = getLogger();

  logger.info({ config: { ...config, authToken: '***' } }, 'Starting Arsenal Context Server');

  // Validate arsenals directory
  if (!existsSync(config.arsenalsDir)) {
    logger.error({ dir: config.arsenalsDir }, 'Arsenals directory not found');
    process.exit(1);
  }

  // Initialize database
  const dbPath = config.dbPath || join(process.cwd(), 'acs.db');
  const db = getDatabase(dbPath);
  initializeSchema(db);
  logger.info({ dbPath }, 'Database initialized');

  // Initialize core components
  const indexBuilder = new IndexBuilder(db, config.arsenalsDir);
  const searchEngine = new SearchEngine(db);
  const compositionEngine = new CompositionEngine(db);

  // Initialize pack system (optional)
  let packRenderer: PackRenderer | null = null;
  const packsDir = join(config.arsenalsDir, 'packs');
  if (existsSync(packsDir)) {
    const packLoader = new PackLoader(packsDir);
    packLoader.loadAllPacks();
    packRenderer = new PackRenderer(packLoader, compositionEngine);
    logger.info({ packsDir }, 'Pack system initialized');
  } else {
    logger.info('Pack system disabled (no packs directory)');
  }

  // Build initial index
  logger.info('Building initial index...');
  await indexBuilder.fullRebuild();
  logger.info('Initial index complete');

  // Start file watcher
  let fileWatcher: FileWatcher | undefined;
  if (config.indexWatch) {
    fileWatcher = new FileWatcher(config.arsenalsDir, indexBuilder);
    fileWatcher.start();
  }

  // Create Express app
  const app = express();

  // Apply middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(securityHeaders());
  app.use(requestLogger());
  app.use(rateLimiter(config));
  app.use(authMiddleware(config));

  // Apply routes
  app.use(createRoutes(db, searchEngine, compositionEngine, indexBuilder, packRenderer, config.arsenalsDir));

  // Error handling
  app.use(errorHandler());

  // Parse bind address
  const [host, portStr] = config.bind.split(':');
  const port = parseInt(portStr, 10);

  // Start server
  const server = app.listen(port, host, () => {
    logger.info({ bind: config.bind }, 'Server listening');
  });

  // Graceful shutdown
  const shutdown = async () => {
    logger.info('Shutting down...');

    // Stop file watcher
    if (fileWatcher) {
      await fileWatcher.stop();
    }

    // Close server
    server.close(() => {
      logger.info('Server closed');

      // Close database
      db.close();

      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);

  return { app, server, db };
}

// Start server if run directly
if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}
