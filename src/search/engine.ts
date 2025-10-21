import Database from 'better-sqlite3';
import { SearchRequest, SearchResponse, SearchResultItem, ArsenalItemType } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger();

/**
 * Search engine using FTS5
 */
export class SearchEngine {
  private cache = new Map<string, SearchResponse>();
  private maxCacheSize = 100;

  constructor(private db: Database.Database) {}

  /**
   * Execute search query
   */
  search(request: SearchRequest): SearchResponse {
    const cacheKey = this.getCacheKey(request);

    // Check cache
    if (this.cache.has(cacheKey)) {
      logger.debug('Cache hit');
      return this.cache.get(cacheKey)!;
    }

    // Build query
    const { query, params } = this.buildQuery(request);
    logger.debug({ query, params }, 'Executing search');

    // Execute query
    const stmt = this.db.prepare(query);
    const rows = stmt.all(...params) as any[];

    // Format results
    const items: SearchResultItem[] = rows.map((row) => ({
      id: row.id,
      type: row.type as ArsenalItemType,
      title: row.title,
      tags: JSON.parse(row.tags),
      modified: row.modified,
      snippet: this.extractSnippet(row.body, request.q),
      score: row.score || 0,
    }));

    // Get total count
    const total = this.getTotalCount(request);

    const response: SearchResponse = {
      items,
      total,
      limit: request.limit || 20,
      offset: request.offset || 0,
    };

    // Cache result
    this.cacheResult(cacheKey, response);

    return response;
  }

  /**
   * Build SQL query from search request
   */
  private buildQuery(request: SearchRequest): { query: string; params: any[] } {
    const params: any[] = [];
    const whereClauses: string[] = [];

    // FTS5 query
    const ftsQuery = this.buildFtsQuery(request.q);
    params.push(ftsQuery);

    // Type filter
    if (request.type) {
      whereClauses.push('items.type = ?');
      params.push(request.type);
    }

    // Tag filter
    if (request.tag) {
      const tags = Array.isArray(request.tag) ? request.tag : [request.tag];
      for (const tag of tags) {
        whereClauses.push('items.tags LIKE ?');
        params.push(`%"${tag}"%`);
      }
    }

    // Build WHERE clause
    const whereClause = whereClauses.length > 0 ? `AND ${whereClauses.join(' AND ')}` : '';

    // Build ORDER BY clause
    const orderBy = this.buildOrderBy(request.sort || 'relevance');

    // Build complete query
    const query = `
      SELECT 
        items.id,
        items.type,
        items.title,
        items.tags,
        items.modified,
        items.body,
        items_fts.rank as score
      FROM items_fts
      JOIN items ON items.rowid = items_fts.rowid
      WHERE items_fts MATCH ?
      ${whereClause}
      ${orderBy}
      LIMIT ? OFFSET ?
    `;

    params.push(request.limit || 20);
    params.push(request.offset || 0);

    return { query, params };
  }

  /**
   * Build FTS5 query string
   */
  private buildFtsQuery(q: string): string {
    // Simple query sanitization and enhancement
    // TODO: Add support for advanced operators (AND, OR, NOT)
    return q.trim().split(/\s+/).join(' OR ');
  }

  /**
   * Build ORDER BY clause
   */
  private buildOrderBy(sort: string): string {
    switch (sort) {
      case 'modified':
        return 'ORDER BY items.modified DESC';
      case 'title':
        return 'ORDER BY items.title ASC';
      case 'relevance':
      default:
        return 'ORDER BY items_fts.rank';
    }
  }

  /**
   * Get total count of matching items
   */
  private getTotalCount(request: SearchRequest): number {
    const params: any[] = [];
    const whereClauses: string[] = [];

    const ftsQuery = this.buildFtsQuery(request.q);
    params.push(ftsQuery);

    if (request.type) {
      whereClauses.push('items.type = ?');
      params.push(request.type);
    }

    if (request.tag) {
      const tags = Array.isArray(request.tag) ? request.tag : [request.tag];
      for (const tag of tags) {
        whereClauses.push('items.tags LIKE ?');
        params.push(`%"${tag}"%`);
      }
    }

    const whereClause = whereClauses.length > 0 ? `AND ${whereClauses.join(' AND ')}` : '';

    const query = `
      SELECT COUNT(*) as count
      FROM items_fts
      JOIN items ON items.rowid = items_fts.rowid
      WHERE items_fts MATCH ?
      ${whereClause}
    `;

    const result = this.db.prepare(query).get(...params) as any;
    return result.count;
  }

  /**
   * Extract snippet with context
   */
  private extractSnippet(body: string, query: string, maxLength = 200): string {
    const queryTerms = query.toLowerCase().split(/\s+/);
    const lowerBody = body.toLowerCase();

    // Find first occurrence of any query term
    let bestIndex = -1;
    for (const term of queryTerms) {
      const index = lowerBody.indexOf(term);
      if (index !== -1 && (bestIndex === -1 || index < bestIndex)) {
        bestIndex = index;
      }
    }

    if (bestIndex === -1) {
      // No match found, return start of body
      return body.substring(0, maxLength).trim() + '...';
    }

    // Extract context around match
    const start = Math.max(0, bestIndex - 100);
    const end = Math.min(body.length, bestIndex + 100);
    let snippet = body.substring(start, end).trim();

    if (start > 0) snippet = '...' + snippet;
    if (end < body.length) snippet = snippet + '...';

    return snippet;
  }

  /**
   * Generate cache key
   */
  private getCacheKey(request: SearchRequest): string {
    return JSON.stringify(request);
  }

  /**
   * Cache search result
   */
  private cacheResult(key: string, result: SearchResponse): void {
    if (this.cache.size >= this.maxCacheSize) {
      // Remove oldest entry
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, result);
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}
