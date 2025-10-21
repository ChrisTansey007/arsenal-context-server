import { readFileSync, readdirSync, existsSync } from 'fs';
import { join, extname } from 'path';
import { PackDefinition } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger();

/**
 * Pack loader for loading and caching pack definitions
 */
export class PackLoader {
  private packs = new Map<string, PackDefinition>();
  private packsDir: string;

  constructor(packsDir: string) {
    this.packsDir = packsDir;
  }

  /**
   * Load all pack definitions from packs directory
   */
  loadAllPacks(): void {
    if (!existsSync(this.packsDir)) {
      logger.warn({ packsDir: this.packsDir }, 'Packs directory not found');
      return;
    }

    try {
      const files = readdirSync(this.packsDir);

      for (const file of files) {
        const ext = extname(file);
        if (ext === '.json' || ext === '.yaml' || ext === '.yml') {
          const packName = file.replace(ext, '');
          this.loadPack(packName);
        }
      }

      logger.info({ count: this.packs.size }, 'Packs loaded');
    } catch (error) {
      logger.error({ error, packsDir: this.packsDir }, 'Failed to load packs');
    }
  }

  /**
   * Load a specific pack definition
   */
  loadPack(name: string): PackDefinition | null {
    // Check cache first
    if (this.packs.has(name)) {
      return this.packs.get(name)!;
    }

    // Try to load from file
    const jsonPath = join(this.packsDir, `${name}.json`);
    const yamlPath = join(this.packsDir, `${name}.yaml`);
    const ymlPath = join(this.packsDir, `${name}.yml`);

    let packPath: string | null = null;
    if (existsSync(jsonPath)) {
      packPath = jsonPath;
    } else if (existsSync(yamlPath)) {
      packPath = yamlPath;
    } else if (existsSync(ymlPath)) {
      packPath = ymlPath;
    }

    if (!packPath) {
      logger.warn({ name }, 'Pack not found');
      return null;
    }

    try {
      const content = readFileSync(packPath, 'utf-8');
      const pack = this.parsePack(content, extname(packPath));

      // Validate pack
      if (!this.validatePack(pack)) {
        logger.error({ name }, 'Invalid pack definition');
        return null;
      }

      // Set name from filename if not in definition
      pack.name = pack.name || name;

      // Cache pack
      this.packs.set(name, pack);

      logger.debug({ name }, 'Pack loaded');
      return pack;
    } catch (error) {
      logger.error({ error, name }, 'Failed to load pack');
      return null;
    }
  }

  /**
   * Get pack from cache
   */
  getPack(name: string): PackDefinition | null {
    return this.packs.get(name) || this.loadPack(name);
  }

  /**
   * Get all loaded packs
   */
  getAllPacks(): PackDefinition[] {
    return Array.from(this.packs.values());
  }

  /**
   * Clear pack cache
   */
  clearCache(): void {
    this.packs.clear();
  }

  /**
   * Parse pack content based on format
   */
  private parsePack(content: string, ext: string): PackDefinition {
    if (ext === '.json') {
      return JSON.parse(content);
    } else {
      // For YAML, we'll use simple JSON for now
      // In production, add yaml parser dependency
      try {
        return JSON.parse(content);
      } catch {
        throw new Error('YAML parsing not implemented. Use JSON format.');
      }
    }
  }

  /**
   * Validate pack definition
   */
  private validatePack(pack: any): pack is PackDefinition {
    if (typeof pack !== 'object' || pack === null) {
      return false;
    }

    if (!pack.description || typeof pack.description !== 'string') {
      return false;
    }

    if (!Array.isArray(pack.include) || pack.include.length === 0) {
      return false;
    }

    if (pack.vars && typeof pack.vars !== 'object') {
      return false;
    }

    return true;
  }
}
