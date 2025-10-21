# Arsenal Context Server (ACS)

[![CI](https://github.com/example/arsenal-context-server/workflows/CI/badge.svg)](https://github.com/example/arsenal-context-server/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org)

**Local HTTP service for Arsenal content indexing, search, and composition**

Arsenal Context Server provides a fast, secure REST API for managing Arsenal content (memories, rules, prompts, workflows, scripts) with full-text search, dependency resolution, and intelligent composition.

## ✨ Features

- 🔍 **Full-Text Search** - Fast FTS5-based keyword search with BM25 ranking
- 🔄 **Smart Composition** - DAG-based dependency resolution with variable substitution  
- 📦 **Pack System** - Pre-configured content bundles for common workflows
- 👀 **Auto-Indexing** - File watcher for automatic updates
- 🔐 **Secure** - Token authentication, rate limiting, input validation
- ⚡ **High Performance** - <150ms search, <300ms composition
- 🐳 **Easy Deployment** - Docker, systemd, or standalone binary

## 🚀 Quick Start

### Installation

```bash
npm install -g arsenal-context-server
```

### Basic Usage

```bash
# Start server with your Arsenal directory
acs --dir ~/arsenals

# Server starts at http://127.0.0.1:4971
```

### First API Call

```bash
# Health check
curl http://localhost:4971/v1/health

# Search for items
curl "http://localhost:4971/v1/search?q=authentication&type=memory"

# Get specific item
curl http://localhost:4971/v1/items/auth-basics

# Compose multiple items
curl -X POST http://localhost:4971/v1/compose \
  -H "Content-Type: application/json" \
  -d '{"ids": ["auth-basics", "api-setup"]}'
```

## 📖 Documentation

- **[API Reference](docs/API_REFERENCE.md)** - Complete API documentation
- **[Deployment Guide](docs/DEPLOYMENT_GUIDE.md)** - Docker, systemd, and more
- **[Architecture](docs/ARCHITECTURE.md)** - System design and components
- **[Contributing](CONTRIBUTING.md)** - Development guidelines
- **[Changelog](CHANGELOG.md)** - Release history

## 🎯 Use Cases

- **AI Context Management** - Provide relevant context to LLMs
- **Development Workflows** - Compose prompts, rules, and memories
- **Knowledge Base** - Search and retrieve technical documentation
- **Automation** - Pack-based deployment of context bundles

## 🏗️ Architecture

```
┌─────────────────────────────────────────┐
│   REST API (Express + TypeScript)      │
├─────────────────────────────────────────┤
│  Search │ Compose │ Packs │ Index Mgmt │
├─────────────────────────────────────────┤
│     SQLite + FTS5 + File Watcher       │
└─────────────────────────────────────────┘
```

**Core Components:**
- **Search Engine** - FTS5 full-text search with caching
- **Composition Engine** - DAG resolver with variable substitution
- **Pack System** - Predefined content bundles
- **Index Builder** - File parsing and indexing
- **File Watcher** - Automatic index updates

## 📊 Performance

- **Search P95:** ≤150ms (1k items)
- **Compose P95:** ≤300ms (10 items)  
- **Full Reindex:** ≤30s (5k items)
- **Concurrent Requests:** 100+ req/s

## 🔒 Security

- **Local-Only:** Binds to 127.0.0.1 by default
- **Authentication:** Dev mode (default) or token-based
- **Rate Limiting:** 100 req/min per IP (configurable)
- **Input Validation:** Zod schemas for all inputs
- **Security Headers:** CSP, X-Frame-Options, etc.

## 🐳 Docker Deployment

```bash
docker run -d \
  -p 4971:4971 \
  -v ~/arsenals:/arsenals:ro \
  -e ACS_AUTH_MODE=token \
  -e ACS_AUTH_TOKEN=your-secret-token \
  ghcr.io/example/arsenal-acs:latest
```

Or use Docker Compose:

```bash
cd ops
docker-compose up -d
```

## ⚙️ Configuration

### Configuration File

Create `.windsurf/acs.json`:

```json
{
  "arsenalsDir": "~/arsenals",
  "bind": "127.0.0.1:4971",
  "authMode": "token",
  "authToken": "your-secret-token",
  "indexWatch": true,
  "logLevel": "info"
}
```

### Environment Variables

```bash
export ACS_ARSENALS_DIR=~/arsenals
export ACS_AUTH_MODE=token
export ACS_AUTH_TOKEN=your-secret-token
export ACS_LOG_LEVEL=info
```

### CLI Flags

```bash
acs --dir ~/arsenals \
    --bind 127.0.0.1:4971 \
    --auth-mode token \
    --auth-token your-secret-token \
    --log-level info
```

**Configuration Precedence:** CLI > Environment > User Config > Project Config > Defaults

## 🧪 Development

### Setup

```bash
git clone https://github.com/example/arsenal-context-server.git
cd arsenal-context-server
npm install
```

### Run Tests

```bash
# All tests
npm test

# Unit tests only
npm run test:unit

# Integration tests
npm run test:integration

# Performance tests  
npm run test:performance

# With coverage
npm run test:coverage
```

### Build

```bash
npm run build
```

### Development Server

```bash
npm run dev -- --dir ~/test-arsenals
```

## 📋 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/v1/health` | GET | Health check |
| `/v1/search` | GET | Search items |
| `/v1/items/:id` | GET | Get single item |
| `/v1/compose` | POST | Compose multiple items |
| `/v1/packs` | GET | List available packs |
| `/v1/packs/:name` | POST | Render a pack |
| `/v1/index/rebuild` | POST | Rebuild index |
| `/v1/index/status` | GET | Index statistics |

See [API Reference](docs/API_REFERENCE.md) for complete documentation.

## 🎨 Arsenal Item Format

### Markdown Files

```markdown
---
id: auth-basics
type: memory
title: Authentication Basics
tags: [auth, security]
merge: [security-rules]
---

# Authentication content here...
```

### Script Files

```bash
#!/bin/bash
# ---
# id: deploy-script
# type: script
# title: Deploy Application
# tags: [deploy]
# ---

# Script content here...
```

**Supported Types:** `memory`, `rule`, `prompt`, `workflow`, `script`

## 📦 Pack System

Create pack definitions in `arsenals/packs/`:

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

Render packs via API:

```bash
curl -X POST http://localhost:4971/v1/packs/web-app-starter \
  -H "Content-Type: application/json" \
  -d '{"vars": {"framework": "Fastify"}}'
```

## 🤝 Contributing

Contributions welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Development Process

1. Fork the repository
2. Create a feature branch
3. Write tests for your changes
4. Ensure tests pass and coverage >80%
5. Submit a pull request

## 📜 License

MIT License - see [LICENSE](LICENSE) for details

## 🙏 Acknowledgments

Built with:
- [Express](https://expressjs.com/) - Web framework
- [SQLite](https://www.sqlite.org/) - Database with FTS5
- [TypeScript](https://www.typescriptlang.org/) - Type safety
- [Vitest](https://vitest.dev/) - Testing framework
- [Pino](https://getpino.io/) - Fast logging
- [Zod](https://zod.dev/) - Schema validation

## 📞 Support

- **Issues:** [GitHub Issues](https://github.com/example/arsenal-context-server/issues)
- **Discussions:** [GitHub Discussions](https://github.com/example/arsenal-context-server/discussions)
- **Documentation:** [docs/](docs/)

---

**Version:** 0.1.0 | **Status:** Production Ready ✅
