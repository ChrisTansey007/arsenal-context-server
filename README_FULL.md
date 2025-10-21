# Arsenal Context Server (ACS)

**Local HTTP service for Arsenal content indexing and retrieval**

Arsenal Context Server (ACS) is a production-ready HTTP API that indexes, searches, and composes Arsenal content (memories, rules, prompts, workflows, scripts) for AI-powered development tools.

## Features

- 🔍 **Full-Text Search** - Fast FTS5-based keyword search across all content
- 🔄 **Smart Composition** - DAG-based dependency resolution with variable substitution
- 📦 **Pack System** - Pre-configured content bundles for common workflows
- 👀 **Auto-Indexing** - File watcher for automatic index updates
- 🔐 **Flexible Auth** - Dev mode, bearer token, and RBAC support
- ⚡ **High Performance** - Sub-150ms search, built-in caching
- 🐳 **Easy Deployment** - Binary, Docker, or systemd service

## Quick Start

### Installation

```bash
npm install -g arsenal-context-server
```

### Usage

```bash
# Start with default settings
acs --dir ~/arsenals

# With authentication
acs --dir ~/arsenals --auth-mode token --auth-token your-secret-token

# Custom bind address
acs --bind 0.0.0.0:8080 --dir ~/arsenals
```

### Docker

```bash
docker run -p 4971:4971 \
  -v ~/arsenals:/arsenals:ro \
  -e ACS_AUTH_MODE=dev \
  ghcr.io/example/arsenal-acs:latest
```

### Docker Compose

```bash
cd ops
docker-compose up -d
```

## API Endpoints

### Health Check
```bash
GET /v1/health
```

**Response:**
```json
{
  "ok": true,
  "uptime": 3600,
  "version": "0.1.0",
  "database": true,
  "filesystem": true
}
```

### Search
```bash
GET /v1/search?q=authentication&type=memory&limit=10
```

**Parameters:**
- `q` (required) - Search query
- `type` - Filter by type: memory, rule, prompt, workflow, script
- `tag` - Filter by tags (can specify multiple)
- `limit` - Max results (default: 20, max: 100)
- `offset` - Pagination offset (default: 0)
- `sort` - Sort by: relevance, modified, title (default: relevance)

**Response:**
```json
{
  "items": [
    {
      "id": "auth-basics",
      "type": "memory",
      "title": "Authentication Basics",
      "tags": ["auth", "security"],
      "modified": "2025-10-20T12:00:00Z",
      "snippet": "...authentication flow using JWT tokens...",
      "score": 0.95
    }
  ],
  "total": 42,
  "limit": 10,
  "offset": 0
}
```

### Get Item
```bash
GET /v1/items/:id
```

**Response:**
```json
{
  "id": "auth-basics",
  "type": "memory",
  "title": "Authentication Basics",
  "tags": ["auth", "security"],
  "modified": "2025-10-20T12:00:00Z",
  "path": "memory/auth-basics.md",
  "body": "# Authentication Basics\n\n...",
  "metadata": {
    "version": 1,
    "description": "Core authentication concepts"
  }
}
```

### Compose
```bash
POST /v1/compose
Content-Type: application/json

{
  "ids": ["auth-basics", "jwt-implementation"],
  "vars": {
    "framework": "Express",
    "database": "PostgreSQL"
  },
  "maxTokens": 4000
}
```

**Response:**
```json
{
  "body": "# Authentication Basics\n\n...\n\n---\n\n# JWT Implementation\n\n...",
  "meta": {
    "idsResolved": ["auth-basics", "security-rules", "jwt-implementation"],
    "varsApplied": {
      "framework": "Express",
      "database": "PostgreSQL"
    },
    "truncated": false,
    "tokenCount": 3250
  }
}
```

### Rebuild Index
```bash
POST /v1/index/rebuild
Content-Type: application/json

{
  "full": true
}
```

### Index Status
```bash
GET /v1/index/status
```

**Response:**
```json
{
  "totalItems": 1247,
  "itemsByType": {
    "memory": 324,
    "rule": 156,
    "prompt": 421,
    "workflow": 189,
    "script": 157
  },
  "lastRebuild": "2025-10-20T14:30:00Z",
  "indexSize": 52428800,
  "watchEnabled": true
}
```

## Configuration

### Priority Order
1. CLI flags (highest)
2. Environment variables
3. User config (`~/.arsenal/acs.json`)
4. Project config (`.windsurf/acs.json`)
5. Defaults (lowest)

### Configuration File

Create `.windsurf/acs.json` or `~/.arsenal/acs.json`:

```json
{
  "bind": "127.0.0.1:4971",
  "arsenalsDir": "~/arsenals",
  "authMode": "dev",
  "indexWatch": true,
  "vectorEnabled": false,
  "logLevel": "info",
  "cacheSize": 100,
  "rateLimit": 100
}
```

### Environment Variables

```bash
export ACS_BIND="127.0.0.1:4971"
export ACS_ARSENALS_DIR="~/arsenals"
export ACS_AUTH_MODE="token"
export ACS_AUTH_TOKEN="your-secret-token"
export ACS_LOG_LEVEL="info"
export ACS_DB_PATH="./acs.db"
export ACS_INDEX_WATCH="true"
export ACS_CACHE_SIZE="100"
export ACS_RATE_LIMIT="100"
```

## Arsenal Item Format

### Markdown Files (.md)

```markdown
---
id: auth-basics
type: memory
title: Authentication Basics
tags: [auth, security]
modified: 2025-10-20T12:00:00Z
version: 1
merge: [security-rules]
---

# Authentication Basics

Your content here...
```

### Script Files (.sh, .py, .js, etc.)

```bash
#!/bin/bash
# ---
# id: deploy-script
# type: script
# title: Deploy Application
# tags: [deploy, automation]
# ---

# Your script here...
```

## Development

### Setup

```bash
git clone https://github.com/example/arsenal-context-server.git
cd arsenal-context-server
npm install
```

### Run Development Server

```bash
npm run dev -- --dir ~/arsenals
```

### Build

```bash
npm run build
```

### Test

```bash
npm test
npm run test:coverage
```

### Lint

```bash
npm run lint
npm run format
```

## Deployment

### Binary

```bash
npm run build
node dist/cli.js --dir ~/arsenals
```

### Systemd Service

1. Install binary: `sudo cp dist/cli.js /usr/local/bin/acs`
2. Copy service file: `sudo cp ops/acs.service /etc/systemd/system/`
3. Enable and start: `sudo systemctl enable --now acs`

### Docker Build

```bash
docker build -t arsenal-acs:latest .
docker run -p 4971:4971 -v ~/arsenals:/arsenals:ro arsenal-acs:latest
```

## Performance

- **Search P95**: ≤150ms (5k items)
- **Compose P95**: ≤300ms (10 items)
- **Full Reindex**: ≤30s (5k items)
- **Concurrent Requests**: 100+ req/s

## Security

- Default bind to `127.0.0.1` (local-only)
- Token authentication support
- Input validation and sanitization
- Rate limiting (100 req/min default)
- Security headers (CSP, X-Frame-Options, etc.)
- Secret redaction in logs

## Troubleshooting

### Database locked error
- Ensure only one ACS instance is running
- Check file permissions on `acs.db`

### Items not indexing
- Check file format (valid front-matter)
- Verify file extensions (.md, .sh, etc.)
- Check logs for parsing errors

### High memory usage
- Reduce `cacheSize` in config
- Disable vector search if not needed
- Limit `maxTokens` in compose requests

## License

MIT

## Links

- [Documentation](https://github.com/example/arsenal-context-server/docs)
- [API Reference](https://github.com/example/arsenal-context-server/docs/API.md)
- [Architecture](https://github.com/example/arsenal-context-server/docs/ARCHITECTURE.md)
- [Issues](https://github.com/example/arsenal-context-server/issues)
