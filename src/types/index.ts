// Arsenal Item Types
export type ArsenalItemType = 'memory' | 'rule' | 'prompt' | 'workflow' | 'script';

// Arsenal Item Interface
export interface ArsenalItem {
  id: string;
  type: ArsenalItemType;
  title: string;
  tags: string[];
  modified: string; // ISO 8601 timestamp
  path: string;
  body: string;
  metadata: Record<string, any>;
}

// Configuration Interface
export interface ACSConfig {
  bind: string; // Server bind address (default: 127.0.0.1:4971)
  arsenalsDir: string; // Arsenal content directory
  authMode: 'dev' | 'token' | 'rbac'; // Authentication mode
  authToken?: string; // Bearer token (if token mode)
  indexWatch: boolean; // Enable file watching
  vectorEnabled: boolean; // Enable vector search
  logLevel: 'debug' | 'info' | 'warn' | 'error';
  cacheSize: number; // Cache size limit in MB
  dbPath?: string; // Database path (default: ./acs.db)
  rateLimit?: number; // Requests per minute
}

// Search Request
export interface SearchRequest {
  q: string; // Query string
  type?: ArsenalItemType; // Filter by type
  tag?: string | string[]; // Filter by tags
  limit?: number; // Max results
  offset?: number; // Pagination offset
  sort?: 'relevance' | 'modified' | 'title';
}

// Search Result Item
export interface SearchResultItem {
  id: string;
  type: ArsenalItemType;
  title: string;
  tags: string[];
  modified: string;
  snippet: string; // Excerpt with highlights
  score: number; // Relevance score
}

// Search Response
export interface SearchResponse {
  items: SearchResultItem[];
  total: number;
  limit: number;
  offset: number;
}

// Compose Request
export interface ComposeRequest {
  ids: string[]; // Item IDs to compose
  vars?: Record<string, string>; // Variables for substitution
  maxTokens?: number; // Token limit
  summarize?: boolean; // Enable summarization
}

// Compose Response
export interface ComposeResponse {
  body: string; // Composed content
  meta: {
    idsResolved: string[]; // All IDs in dependency order
    varsApplied: Record<string, string>; // Variables used
    truncated: boolean; // Was content truncated?
    tokenCount: number; // Estimated token count
  };
}

// Pack Definition
export interface PackDefinition {
  name: string;
  description: string;
  include: string[]; // Item IDs to include
  vars?: Record<string, string>; // Default variables
}

// Index Status
export interface IndexStatus {
  totalItems: number;
  itemsByType: Record<ArsenalItemType, number>;
  lastRebuild: string;
  indexSize: number; // Bytes
  watchEnabled: boolean;
}

// Health Response
export interface HealthResponse {
  ok: boolean;
  uptime: number; // Seconds
  version: string;
  database: boolean;
  filesystem: boolean;
}
