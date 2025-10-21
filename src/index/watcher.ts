import chokidar from 'chokidar';
import { IndexBuilder } from './builder';
import { getLogger } from '../utils/logger';

const logger = getLogger();

/**
 * File watcher for automatic index updates
 */
export class FileWatcher {
  private watcher?: chokidar.FSWatcher;

  constructor(
    private arsenalsDir: string,
    private indexBuilder: IndexBuilder
  ) {}

  /**
   * Start watching for file changes
   */
  start(): void {
    logger.info({ dir: this.arsenalsDir }, 'Starting file watcher');

    this.watcher = chokidar.watch(this.arsenalsDir, {
      persistent: true,
      ignoreInitial: true,
      ignored: ['**/node_modules/**', '**/.git/**', '**/.*'],
      awaitWriteFinish: {
        stabilityThreshold: 500,
        pollInterval: 100,
      },
    });

    this.watcher
      .on('add', (path) => this.handleFileChange('add', path))
      .on('change', (path) => this.handleFileChange('change', path))
      .on('unlink', (path) => this.handleFileChange('unlink', path))
      .on('error', (error) => logger.error({ error }, 'Watcher error'));
  }

  /**
   * Stop watching
   */
  async stop(): Promise<void> {
    if (this.watcher) {
      logger.info('Stopping file watcher');
      await this.watcher.close();
      this.watcher = undefined;
    }
  }

  /**
   * Handle file change events
   */
  private async handleFileChange(event: string, path: string): Promise<void> {
    logger.debug({ event, path }, 'File change detected');

    // Check if file is an Arsenal file
    const ext = path.split('.').pop()?.toLowerCase();
    if (!['md', 'sh', 'bash', 'py', 'js', 'ts'].includes(ext || '')) {
      return;
    }

    try {
      if (event === 'unlink') {
        await this.indexBuilder.deleteItem(path);
      } else {
        await this.indexBuilder.incrementalUpdate(path);
      }
      logger.info({ event, path }, 'Index updated');
    } catch (error) {
      logger.error({ error, event, path }, 'Failed to update index');
    }
  }
}
