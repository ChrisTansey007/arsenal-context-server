# Arsenal Context Server - Architecture

Complete system architecture documentation for Arsenal Context Server v0.1.0

---

## System Overview

Arsenal Context Server (ACS) is a local HTTP service that indexes, searches, and composes Arsenal content (memories, rules, prompts, workflows, scripts) for AI-powered development tools.

```
┌─────────────────────────────────────────────────────────────────┐
│                      Arsenal Context Server                      │
│                                                                  │
│  ┌────────────┐  ┌────────────┐  ┌────────────┐  ┌───────────┐ │
│  │   Search   │  │  Compose   │  │   Packs    │  │  Index    │ │
│  │   Engine   │  │   Engine   │  │   System   │  │  Manager  │ │
│  └────────────┘  └────────────┘  └────────────┘  └───────────┘ │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                    REST API Layer                         │  │
│  │   /search  /items/:id  /compose  /packs  /index/*        │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Middleware Layer                             │  │
│  │  Auth │ Rate Limit │ Logging │ Validation │ Security     │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │                  Data Layer                               │  │
│  │  SQLite + FTS5  │  File Watcher  │  Parser  │  Cache     │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
           ▲                                          │
           │                                          │
           │                                          ▼
    ┌──────────────┐                      ┌──────────────────┐
    │   Clients    │                      │  Arsenal Files   │
    │  CLI/MCP/UI  │                      │  (.md, .sh, .py) │
    └──────────────┘                      └──────────────────┘
```

---

## Component Architecture

### 1. REST API Layer

**Location:** `src/api/routes.ts`

**Responsibilities:**
- HTTP request handling
- Input validation
- Response formatting
- Error handling

**Endpoints:**
```
GET  /v1/health          - Health check
GET  /v1/search          - Search items
GET  /v1/items/:id       - Get single item
POST /v1/compose         - Compose multiple items
GET  /v1/packs           - List available packs
POST /v1/packs/:name     - Render a pack
POST /v1/index/rebuild   - Rebuild index
GET  /v1/index/status    - Index statistics
```

**Data Flow:**
```
HTTP Request
    ↓
Middleware (Auth, Rate Limit, Logging)
    ↓
Route Handler (Validation)
    ↓
Business Logic (Search/Compose/Index)
    ↓
Database Query
    ↓
Response Formatting
    ↓
HTTP Response
```

---

### 2. Middleware Layer

**Location:** `src/api/middleware.ts`

**Components:**

#### Authentication Middleware
- **Dev Mode:** No authentication (default for localhost)
- **Token Mode:** Bearer token validation
- **RBAC Mode:** Role-based access control (v0.2+)

#### Rate Limiting
- Per-IP request counting
- Sliding window (60 seconds)
- Configurable limits (default: 100 req/min)
- 429 response on limit exceeded

#### Request Logging
- Structured JSON logs (Pino)
- Request/response timing
- Error context
- Secret redaction

#### Security Headers
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Content-Security-Policy: default-src 'self'`

---

### 3. Search Engine

**Location:** `src/search/engine.ts`

**Architecture:**
```
Query → Validation → FTS5 Search → Ranking → Filtering → Pagination → Cache → Response
```

**Key Features:**
- **Full-Text Search:** SQLite FTS5 with BM25 ranking
- **Filters:** Type, tags, date range
- **Pagination:** Offset/limit support
- **Caching:** LRU cache for repeated queries
- **Snippet Extraction:** Context-aware excerpts

**Database Schema:**
```sql
items_fts USING fts5(id, title, tags, body)
```

**Performance:**
- P95 latency: ≤150ms (1k items)
- Cache hit rate: ~70% typical usage
- Concurrent searches: Yes (SQLite read-only)

---

### 4. Composition Engine

**Location:** `src/compose/engine.ts`

**Architecture:**
```
Input IDs
    ↓
DAG Resolution (Topological Sort)
    ↓
Fetch Items from Database
    ↓
Type-Based Ordering (memory → rule → prompt → workflow → script)
    ↓
Variable Substitution
    ↓
Content Merging
    ↓
Token Estimation & Truncation
    ↓
Composed Result
```

**Key Features:**

#### Dependency Resolution
- Build directed acyclic graph (DAG) from `merge` fields
- Topological sort for deterministic ordering
- Circular dependency detection
- Missing dependency handling

#### Variable Substitution
- Parse variable definitions from prompts
- Validate required variables
- Apply defaults
- Substitute `${varName}` in content

#### Token Management
- Estimate token count (4 chars ≈ 1 token)
- Truncate content if exceeds `maxTokens`
- Preserve structure when truncating

**Performance:**
- P95 latency: ≤300ms (10 items)
- Handles complex dependency graphs
- Efficient caching of parsed items

---

### 5. Index Builder

**Location:** `src/index/builder.ts`

**Architecture:**
```
Arsenal Directory
    ↓
File Scanner (Recursive)
    ↓
Parser (Markdown / Scripts)
    ↓
Database Insert (Transaction)
    ↓
FTS5 Index (Auto-sync via Triggers)
    ↓
Dependency Graph (Merges Table)
```

**Key Features:**

#### File Scanner
- Recursive directory traversal
- File type filtering (.md, .sh, .py, .js, .ts)
- Respect .gitignore patterns
- Symlink safety

#### Parser
- **Markdown:** YAML front-matter extraction
- **Scripts:** Comment-based front-matter
- ID normalization (lowercase)
- Type validation
- Metadata extraction

#### Incremental Updates
- File watcher (chokidar)
- Debounced change detection (500ms)
- Add/modify/delete handling
- Transaction-based updates

**Performance:**
- Full rebuild: ≤30s (5k items)
- Incremental update: <100ms per file
- Background processing

---

### 6. Pack System

**Location:** `src/packs/`

**Architecture:**
```
Pack Definition (JSON/YAML)
    ↓
Pack Loader (Cache)
    ↓
Pack Renderer
    ↓
Composition Engine (Reuse)
    ↓
Composed Pack
```

**Pack Definition:**
```json
{
  "name": "web-app-starter",
  "description": "Web application starter pack",
  "include": ["auth-basics", "api-setup", "testing-guide"],
  "vars": {
    "framework": "Express",
    "database": "PostgreSQL"
  }
}
```

**Features:**
- Pack caching for performance
- Variable merging (pack vars + request vars)
- Reuses composition engine
- JSON/YAML format support

---

### 7. Data Layer

**Location:** `src/db/schema.ts`

**Database Schema:**

```sql
-- Main items table
CREATE TABLE items (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  tags TEXT NOT NULL,        -- JSON array
  modified TEXT NOT NULL,     -- ISO 8601
  path TEXT NOT NULL,
  body TEXT NOT NULL,
  metadata TEXT NOT NULL      -- JSON object
);

-- Full-text search index
CREATE VIRTUAL TABLE items_fts USING fts5(
  id, title, tags, body,
  content='items',
  content_rowid='rowid'
);

-- Dependency tracking
CREATE TABLE merges (
  parent_id TEXT NOT NULL,
  child_id TEXT NOT NULL,
  PRIMARY KEY (parent_id, child_id),
  FOREIGN KEY (parent_id) REFERENCES items(id),
  FOREIGN KEY (child_id) REFERENCES items(id)
);

-- Pack definitions
CREATE TABLE packs (
  name TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  include TEXT NOT NULL,     -- JSON array
  vars TEXT                   -- JSON object
);

-- Metadata
CREATE TABLE metadata (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

**Indexes:**
```sql
CREATE INDEX idx_items_type ON items(type);
CREATE INDEX idx_items_modified ON items(modified DESC);
```

**Optimizations:**
- WAL mode for concurrent reads
- 64MB cache size
- Prepared statements
- Auto-sync FTS triggers

---

## Data Flow Diagrams

### Search Flow

```
┌─────────┐
│ Client  │
└────┬────┘
     │ GET /v1/search?q=auth&type=memory
     ▼
┌──────────────┐
│  Middleware  │
│ Auth│Logging │
└─────┬────────┘
      │
      ▼
┌──────────────────┐
│  Route Handler   │
│  Validate Query  │
└─────┬────────────┘
      │
      ▼
┌─────────────────┐         ┌───────┐
│  Search Engine  │────────▶│ Cache │
└─────┬───────────┘         └───────┘
      │ Cache Miss
      ▼
┌──────────────────────┐
│      SQLite          │
│  FTS5 Search Query   │
│  SELECT FROM items_  │
│  fts WHERE...        │
└──────┬───────────────┘
       │
       ▼
┌──────────────────────┐
│   Format Response    │
│   Extract Snippets   │
│   Apply Pagination   │
└──────┬───────────────┘
       │
       ▼
┌─────────────┐
│  JSON       │
│  Response   │
└─────────────┘
```

### Composition Flow

```
┌─────────┐
│ Client  │
└────┬────┘
     │ POST /v1/compose
     │ {ids: ['a', 'b'], vars: {x: 'y'}}
     ▼
┌──────────────────┐
│  Route Handler   │
│  Validate Input  │
└─────┬────────────┘
      │
      ▼
┌────────────────────────┐
│  Composition Engine    │
│  1. Resolve DAG        │
│  2. Fetch Items        │
│  3. Sort by Type       │
│  4. Substitute Vars    │
│  5. Merge Content      │
│  6. Estimate Tokens    │
│  7. Truncate if needed │
└──────┬─────────────────┘
       │
       ▼
┌──────────────────┐
│   SQLite         │
│   SELECT * FROM  │
│   items WHERE id │
│   IN (...)       │
└──────┬───────────┘
       │
       ▼
┌──────────────────┐
│  Format Response │
│  {body, meta}    │
└──────┬───────────┘
       │
       ▼
┌─────────────┐
│  JSON       │
│  Response   │
└─────────────┘
```

### Index Building Flow

```
┌─────────────────┐
│ Arsenal Files   │
│ (.md, .sh, .py) │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│  File Watcher   │
│  (chokidar)     │
└────┬────────────┘
     │ Change Detected
     ▼
┌─────────────────┐
│  Index Builder  │
│  1. Scan Files  │
│  2. Parse       │
│  3. Extract     │
└────┬────────────┘
     │
     ▼
┌─────────────────┐
│     Parser      │
│  Front-matter   │
│  + Body         │
└────┬────────────┘
     │
     ▼
┌──────────────────────────┐
│       SQLite             │
│  BEGIN TRANSACTION       │
│  INSERT INTO items       │
│  (triggers update FTS)   │
│  INSERT INTO merges      │
│  COMMIT                  │
└──────────────────────────┘
```

---

## Configuration Architecture

**Precedence:** CLI flags > Environment > User config > Project config > Defaults

```
┌───────────────┐
│   CLI Args    │ --bind, --dir, etc.
└──────┬────────┘
       │ Highest Priority
       ▼
┌───────────────┐
│  Environment  │ ACS_BIND, ACS_AUTH_MODE, etc.
└──────┬────────┘
       │
       ▼
┌───────────────────┐
│   User Config     │ ~/.arsenal/acs.json
└──────┬────────────┘
       │
       ▼
┌─────────────────────┐
│   Project Config    │ .windsurf/acs.json
└──────┬──────────────┘
       │
       ▼
┌───────────────┐
│   Defaults    │ bind: 127.0.0.1:4971, authMode: dev
└───────────────┘
```

---

## Security Architecture

### Defense Layers

```
Internet ───X───> Firewall
                    │
                    ▼
              ┌─────────────┐
              │  127.0.0.1  │ Local-only binding
              └──────┬──────┘
                     │
                     ▼
              ┌─────────────────┐
              │  Rate Limiter   │ 100 req/min
              └──────┬──────────┘
                     │
                     ▼
              ┌─────────────────┐
              │  Auth Middleware│ Token validation
              └──────┬──────────┘
                     │
                     ▼
              ┌─────────────────┐
              │  Input Validator│ Zod schemas
              └──────┬──────────┘
                     │
                     ▼
              ┌─────────────────┐
              │  Business Logic │
              └─────────────────┘
```

### Security Features

- **Network:** Local-only bind by default
- **Authentication:** Token-based (dev mode for local)
- **Input Validation:** Zod schemas for all inputs
- **Rate Limiting:** Per-IP throttling
- **Security Headers:** CSP, X-Frame-Options, etc.
- **Secret Redaction:** Logs never expose tokens/passwords
- **Path Sanitization:** Prevent directory traversal
- **Body Size Limits:** 10MB max request size

---

## Deployment Architectures

### Docker Deployment

```
┌────────────────────────────────────────┐
│         Docker Container               │
│                                        │
│  ┌──────────────────────────────────┐ │
│  │   ACS Server (Node.js)           │ │
│  │   Port 4971                      │ │
│  └──────────────────────────────────┘ │
│                                        │
│  ┌──────────────┐  ┌───────────────┐ │
│  │  /arsenals   │  │   /data       │ │
│  │  (volume)    │  │   (volume)    │ │
│  └──────────────┘  └───────────────┘ │
└────────────────────────────────────────┘
         ↑                    ↑
         │                    │
  Host arsenals         Persistent DB
```

### Systemd Deployment

```
┌────────────────────────────────────┐
│        Linux System                │
│                                    │
│  ┌──────────────────────────────┐ │
│  │   systemd (acs.service)      │ │
│  └────────┬─────────────────────┘ │
│           │                        │
│           ▼                        │
│  ┌──────────────────────────────┐ │
│  │   ACS Binary                 │ │
│  │   User: arsenal              │ │
│  │   Port: 4971                 │ │
│  └──────────────────────────────┘ │
│                                    │
│  /home/arsenal/arsenals  (read)    │
│  /var/lib/acs/acs.db     (write)   │
└────────────────────────────────────┘
```

---

## Performance Characteristics

### Latency Targets

| Operation | Target | Typical | Notes |
|-----------|--------|---------|-------|
| Search (P95) | ≤150ms | ~50ms | 1k items, cached |
| Compose (P95) | ≤300ms | ~100ms | 10 items |
| Get Item | ≤50ms | ~10ms | Single query |
| Full Reindex | ≤30s | ~10s | 5k items |
| Incremental Update | ≤100ms | ~20ms | Single file |

### Scalability

- **Items:** Tested up to 5k items
- **Concurrent Requests:** 100+ req/s
- **Memory:** ~100-200MB typical
- **Disk:** ~1MB per 100 items (compressed)

### Caching Strategy

- **Search Results:** LRU cache, 100 entries
- **Parsed Items:** Database (SQLite cache)
- **Pack Definitions:** In-memory cache
- **FTS Index:** SQLite internal caching

---

## Technology Stack

| Layer | Technology | Reason |
|-------|------------|--------|
| Runtime | Node.js 18+ | Async I/O, rich ecosystem |
| Language | TypeScript | Type safety, developer experience |
| Framework | Express | Mature, flexible, well-documented |
| Database | SQLite | Embedded, fast, FTS5 support |
| FTS | FTS5 | Built-in, BM25 ranking |
| File Watch | chokidar | Cross-platform, reliable |
| Logging | Pino | Fast, structured, redaction |
| Validation | Zod | Type-safe, composable |
| Testing | Vitest | Fast, modern, TypeScript |
| Container | Docker | Portable, isolated |

---

## Design Decisions

### Why SQLite?

- **Embedded:** No separate database server
- **Fast:** Local file access, in-process
- **FTS5:** Built-in full-text search
- **Simple:** Single file, easy backup
- **Reliable:** Battle-tested, ACID compliant

### Why Not PostgreSQL?

- Requires separate server process
- Overkill for local-only service
- FTS capabilities less optimized
- More complex deployment

### Why Express?

- Well-documented, stable
- Large middleware ecosystem
- TypeScript support
- Familiar to most developers

### Why Not Fastify?

- Marginally faster (not needed for local use)
- Smaller ecosystem
- Express is "good enough"

---

## Future Enhancements (v0.2+)

1. **Vector Search:** Semantic similarity with embeddings
2. **RBAC:** Fine-grained role-based access control
3. **Summarization:** LLM-based content condensation
4. **Metrics Endpoint:** Prometheus-compatible /metrics
5. **GraphQL API:** Alternative to REST
6. **Real-time Updates:** WebSocket notifications
7. **Multi-tenant:** Support multiple Arsenal directories

---

## References

- [SQLite FTS5 Documentation](https://www.sqlite.org/fts5.html)
- [Express Documentation](https://expressjs.com/)
- [Pino Logging](https://getpino.io/)
- [Zod Validation](https://zod.dev/)
