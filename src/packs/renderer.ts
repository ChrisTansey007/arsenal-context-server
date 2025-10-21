import { CompositionEngine } from '../compose/engine';
import { PackLoader } from './loader';
import { ComposeResponse } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger();

/**
 * Pack renderer using composition engine
 */
export class PackRenderer {
  constructor(
    private packLoader: PackLoader,
    private compositionEngine: CompositionEngine
  ) {}

  /**
   * Render a pack with optional variable overrides
   */
  renderPack(
    packName: string,
    vars?: Record<string, string>,
    maxTokens?: number
  ): ComposeResponse {
    logger.debug({ packName, vars }, 'Rendering pack');

    // Load pack definition
    const pack = this.packLoader.getPack(packName);

    if (!pack) {
      throw new Error(`Pack not found: ${packName}`);
    }

    // Merge pack vars with provided vars (provided vars take precedence)
    const mergedVars = {
      ...(pack.vars || {}),
      ...(vars || {}),
    };

    // Use composition engine to render
    const result = this.compositionEngine.compose({
      ids: pack.include,
      vars: mergedVars,
      maxTokens,
    });

    logger.info(
      {
        packName,
        itemCount: pack.include.length,
        tokenCount: result.meta.tokenCount,
      },
      'Pack rendered'
    );

    return result;
  }

  /**
   * List all available packs
   */
  listPacks(): Array<{ name: string; description: string; itemCount: number }> {
    const packs = this.packLoader.getAllPacks();

    return packs.map((pack) => ({
      name: pack.name,
      description: pack.description,
      itemCount: pack.include.length,
    }));
  }
}
