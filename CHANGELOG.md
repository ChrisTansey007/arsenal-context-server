# Changelog

All notable changes to Arsenal Context Server will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2025-10-21

### Added

#### Core Features
- **REST API** with 8 endpoints for search, composition, and management
  - `GET /v1/health` - Health check endpoint
  - `GET /v1/search` - Full-text search with filters
  - `GET /v1/items/:id` - Get single item by ID
  - `POST /v1/compose` - Compose multiple items with dependencies
  - `GET /v1/packs` - List available packs
  - `POST /v1/packs/:name` - Render predefined pack
  - `POST /v1/index/rebuild` - Trigger index rebuild
  - `GET /v1/index/status` - Get index statistics

#### Search & Indexing
- **Full-text search** using SQLite FTS5 with BM25 ranking
- **Type filtering** (memory, rule, prompt, workflow, script)
- **Tag filtering** with multi-tag support
- **Pagination** with offset/limit
- **Snippet extraction** with context
- **File watcher** for automatic index updates (chokidar)
- **Incremental indexing** for fast updates
- **Support for multiple file types**: Markdown (.md) and scripts (.sh, .bash, .py, .js, .ts)

#### Composition Engine
- **DAG-based dependency resolution** with topological sort
- **Circular dependency detection**
- **Type-based ordering** (memory → rule → prompt → workflow → script)
- **Variable substitution** with `${varName}` syntax
- **Required variable validation**
- **Token estimation** (4 chars ≈ 1 token)
- **Content truncation** with configurable maxTokens

#### Pack System
- **Pack loader** for JSON/YAML pack definitions
- **Pack caching** for performance
- **Pack renderer** using composition engine
- **Default variable** support with override capability
- **List packs endpoint**

#### Authentication & Security
- **Dev mode** - No authentication for localhost (default)
- **Token mode** - Bearer token authentication
- **Rate limiting** - Per-IP throttling (100 req/min default)
- **Input validation** - Zod schemas for all inputs
- **Security headers** - CSP, X-Frame-Options, X-Content-Type-Options
- **Secret redaction** in logs (Pino)
- **Path sanitization** to prevent directory traversal
- **Request body size limits** (10MB max)

#### Configuration
- **Multi-source configuration** with precedence: CLI > Env > User > Project > Defaults
- **Project config** support (.windsurf/acs.json)
- **User config** support (~/.arsenal/acs.json)
- **Environment variables** (ACS_* prefix)
- **CLI flags** for all options
- **Schema validation** for configuration

#### Observability
- **Structured JSON logging** with Pino
- **Request/response timing**
- **Error logging** with context
- **Configurable log levels** (debug, info, warn, error)
- **Health check endpoint** with database and filesystem status

#### Deployment
- **Docker support** with multi-stage build
- **Docker Compose** configuration
- **Systemd service** file with security hardening
- **Standalone binary** via npm
- **Cross-platform** support (Linux, macOS, Windows)

### Testing
- **Unit tests** for parser, config, search, composition, packs
- **Integration tests** for all API endpoints
- **Performance tests** with P95 targets
- **Test coverage** tracking with Vitest
- **CI/CD pipeline** with GitHub Actions
  - Automated testing on push/PR
  - Multi-OS testing (Ubuntu, Windows, macOS)
  - Multi-Node version testing (18, 20)
  - Security scanning
  - Docker build verification

### Documentation
- **Comprehensive README** with quick start and examples
- **Complete API reference** with all endpoints documented
- **Deployment guide** for all deployment options
- **Architecture documentation** with diagrams and design decisions
- **Sample Arsenal items** (memory, prompt, rule, workflow, script)
- **Sample pack definition**
- **API response samples**

### Performance
- **Search P95** ≤150ms (tested with 1k items)
- **Compose P95** ≤300ms (tested with 10 items)
- **Full reindex** ≤30s (5k items target)
- **LRU caching** for search results
- **SQLite optimizations** (WAL mode, prepared statements)

### Developer Experience
- **TypeScript** with strict mode
- **ESLint** configuration
- **Prettier** code formatting
- **Hot reload** development server
- **Comprehensive type safety**
- **Clear error messages**

## [0.0.1] - 2025-10-20

### Added
- Initial project structure
- Basic documentation skeleton

---

## Upgrade Guide

### From 0.0.x to 0.1.0

This is the first production-ready release. No migration needed.

**New Configuration Options:**
- `arsenalsDir` - Required: path to Arsenal content directory
- `bind` - Server bind address (default: 127.0.0.1:4971)
- `authMode` - Authentication mode: dev, token, rbac
- `indexWatch` - Enable file watching (default: true)
- `logLevel` - Logging level (default: info)

**Breaking Changes:**
- None (first release)

---

## Links

- [GitHub Repository](https://github.com/example/arsenal-context-server)
- [Documentation](https://github.com/example/arsenal-context-server/docs)
- [Issue Tracker](https://github.com/example/arsenal-context-server/issues)

[Unreleased]: https://github.com/example/arsenal-context-server/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/example/arsenal-context-server/releases/tag/v0.1.0
[0.0.1]: https://github.com/example/arsenal-context-server/releases/tag/v0.0.1
