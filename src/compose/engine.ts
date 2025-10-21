import Database from 'better-sqlite3';
import { ComposeRequest, ComposeResponse, ArsenalItem, ArsenalItemType } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger();

const TYPE_ORDER: Record<ArsenalItemType, number> = {
  memory: 0,
  rule: 1,
  prompt: 2,
  workflow: 3,
  script: 4,
};

/**
 * Composition engine for merging Arsenal items
 */
export class CompositionEngine {
  constructor(private db: Database.Database) {}

  /**
   * Compose items based on request
   */
  compose(request: ComposeRequest): ComposeResponse {
    logger.debug({ ids: request.ids }, 'Composing items');

    // 1. Resolve dependencies
    const resolvedIds = this.resolveDependencies(request.ids);

    // 2. Fetch items
    const items = this.fetchItems(resolvedIds);

    // 3. Sort by type and ID
    const sorted = this.sortItems(items);

    // 4. Apply variable substitution
    const composed = this.mergeItems(sorted, request.vars || {});

    // 5. Estimate token count
    const tokenCount = this.estimateTokens(composed);

    // 6. Apply token limit
    let body = composed;
    let truncated = false;
    if (request.maxTokens && tokenCount > request.maxTokens) {
      body = this.truncateContent(composed, request.maxTokens);
      truncated = true;
    }

    return {
      body,
      meta: {
        idsResolved: sorted.map((item) => item.id),
        varsApplied: request.vars || {},
        truncated,
        tokenCount: this.estimateTokens(body),
      },
    };
  }

  /**
   * Resolve dependencies using DAG
   */
  private resolveDependencies(ids: string[]): string[] {
    const visited = new Set<string>();
    const visiting = new Set<string>();
    const result: string[] = [];

    const visit = (id: string) => {
      if (visited.has(id)) return;
      if (visiting.has(id)) {
        throw new Error(`Circular dependency detected involving: ${id}`);
      }

      visiting.add(id);

      // Get dependencies
      const deps = this.getDependencies(id);
      for (const dep of deps) {
        visit(dep);
      }

      visiting.delete(id);
      visited.add(id);
      result.push(id);
    };

    for (const id of ids) {
      visit(id);
    }

    return result;
  }

  /**
   * Get dependencies for an item
   */
  private getDependencies(id: string): string[] {
    const rows = this.db
      .prepare('SELECT child_id FROM merges WHERE parent_id = ?')
      .all(id) as any[];
    return rows.map((row) => row.child_id);
  }

  /**
   * Fetch items from database
   */
  private fetchItems(ids: string[]): ArsenalItem[] {
    const items: ArsenalItem[] = [];
    const stmt = this.db.prepare('SELECT * FROM items WHERE id = ?');

    for (const id of ids) {
      const row = stmt.get(id) as any;
      if (row) {
        items.push({
          id: row.id,
          type: row.type as ArsenalItemType,
          title: row.title,
          tags: JSON.parse(row.tags),
          modified: row.modified,
          path: row.path,
          body: row.body,
          metadata: JSON.parse(row.metadata),
        });
      } else {
        logger.warn({ id }, 'Item not found');
      }
    }

    return items;
  }

  /**
   * Sort items by type order and ID
   */
  private sortItems(items: ArsenalItem[]): ArsenalItem[] {
    return items.sort((a, b) => {
      const typeOrder = TYPE_ORDER[a.type] - TYPE_ORDER[b.type];
      if (typeOrder !== 0) return typeOrder;
      return a.id.localeCompare(b.id);
    });
  }

  /**
   * Merge items with variable substitution
   */
  private mergeItems(items: ArsenalItem[], vars: Record<string, string>): string {
    const sections: string[] = [];

    for (const item of items) {
      // Validate required variables
      if (item.metadata.vars && item.metadata.vars.required) {
        for (const required of item.metadata.vars.required) {
          if (!vars[required]) {
            throw new Error(`Required variable missing: ${required}`);
          }
        }
      }

      // Apply variable substitution
      let body = item.body;
      for (const [key, value] of Object.entries(vars)) {
        const pattern = new RegExp(`\\$\\{${key}\\}`, 'g');
        body = body.replace(pattern, value);
      }

      // Add section separator
      sections.push(`# ${item.title}\n\n${body}`);
    }

    return sections.join('\n\n---\n\n');
  }

  /**
   * Estimate token count (4 chars ≈ 1 token)
   */
  private estimateTokens(content: string): number {
    return Math.ceil(content.length / 4);
  }

  /**
   * Truncate content to fit token limit
   */
  private truncateContent(content: string, maxTokens: number): string {
    const maxChars = maxTokens * 4;
    if (content.length <= maxChars) {
      return content;
    }

    // Truncate and add indicator
    return content.substring(0, maxChars - 50) + '\n\n... [Content truncated] ...';
  }
}
