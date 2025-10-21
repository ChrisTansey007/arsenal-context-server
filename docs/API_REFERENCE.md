# Arsenal Context Server - API Reference

Complete API documentation for Arsenal Context Server v0.1.0

## Base URL

```
http://127.0.0.1:4971
```

## Authentication

### Dev Mode (Default)
No authentication required. Suitable for local development only.

### Token Mode
Include Bearer token in Authorization header:

```bash
Authorization: Bearer your-secret-token
```

Configure token:
```bash
acs --auth-mode token --auth-token your-secret-token
```

## Common Headers

### Request Headers
- `Content-Type: application/json` (for POST requests)
- `Authorization: Bearer <token>` (if token mode)

### Response Headers
- `Content-Type: application/json`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Content-Security-Policy: default-src 'self'`

## Error Responses

All errors follow this format:

```json
{
  "error": "Error message"
}
```

### HTTP Status Codes
- `200 OK` - Success
- `400 Bad Request` - Invalid input
- `401 Unauthorized` - Missing or invalid auth token
- `404 Not Found` - Resource not found
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error
- `503 Service Unavailable` - Service not ready

---

## Endpoints

### 1. Health Check

Check server health and status.

**Endpoint:** `GET /v1/health`

**Parameters:** None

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

**Fields:**
- `ok` (boolean) - Overall health status
- `uptime` (number) - Server uptime in seconds
- `version` (string) - Server version
- `database` (boolean) - Database connectivity
- `filesystem` (boolean) - Filesystem access

**Example:**
```bash
curl http://localhost:4971/v1/health
```

---

### 2. Search

Search Arsenal items using full-text search.

**Endpoint:** `GET /v1/search`

**Query Parameters:**
- `q` (required, string) - Search query
- `type` (optional, string) - Filter by type: `memory`, `rule`, `prompt`, `workflow`, `script`
- `tag` (optional, string | string[]) - Filter by tags
- `limit` (optional, number) - Max results (1-100, default: 20)
- `offset` (optional, number) - Pagination offset (default: 0)
- `sort` (optional, string) - Sort by: `relevance`, `modified`, `title` (default: `relevance`)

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
  "limit": 20,
  "offset": 0
}
```

**Examples:**

Basic search:
```bash
curl "http://localhost:4971/v1/search?q=authentication"
```

Filter by type:
```bash
curl "http://localhost:4971/v1/search?q=auth&type=memory"
```

Filter by tags:
```bash
curl "http://localhost:4971/v1/search?q=auth&tag=security&tag=jwt"
```

Pagination:
```bash
curl "http://localhost:4971/v1/search?q=test&limit=10&offset=20"
```

---

### 3. Get Item

Retrieve a single Arsenal item by ID.

**Endpoint:** `GET /v1/items/:id`

**Path Parameters:**
- `id` (required, string) - Item ID

**Response:**
```json
{
  "id": "auth-basics",
  "type": "memory",
  "title": "Authentication Basics",
  "tags": ["auth", "security"],
  "modified": "2025-10-20T12:00:00Z",
  "path": "memory/auth-basics.md",
  "body": "# Authentication Basics\n\nContent here...",
  "metadata": {
    "version": 1,
    "description": "Core authentication concepts",
    "merge": ["security-rules"]
  }
}
```

**Error Responses:**
- `404` - Item not found
- `400` - Invalid item ID

**Example:**
```bash
curl http://localhost:4971/v1/items/auth-basics
```

---

### 4. Compose

Compose multiple Arsenal items with dependency resolution and variable substitution.

**Endpoint:** `POST /v1/compose`

**Request Body:**
```json
{
  "ids": ["auth-basics", "jwt-implementation"],
  "vars": {
    "framework": "Express",
    "database": "PostgreSQL"
  },
  "maxTokens": 4000,
  "summarize": false
}
```

**Fields:**
- `ids` (required, string[]) - Item IDs to compose (min: 1)
- `vars` (optional, object) - Variables for substitution
- `maxTokens` (optional, number) - Token limit (100-100000)
- `summarize` (optional, boolean) - Enable summarization (default: false, v0.2+)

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

**Fields:**
- `body` (string) - Composed content
- `meta.idsResolved` (string[]) - All resolved IDs in dependency order
- `meta.varsApplied` (object) - Variables applied
- `meta.truncated` (boolean) - Whether content was truncated
- `meta.tokenCount` (number) - Estimated token count

**Error Responses:**
- `400` - Invalid request (missing IDs, required variables, etc.)
- `400` - Circular dependency detected
- `404` - One or more items not found

**Example:**
```bash
curl -X POST http://localhost:4971/v1/compose \
  -H "Content-Type: application/json" \
  -d '{
    "ids": ["auth-basics", "jwt-implementation"],
    "vars": {"framework": "Express"},
    "maxTokens": 4000
  }'
```

---

### 5. Render Pack

Render a predefined content pack.

**Endpoint:** `POST /v1/packs/:name`

**Path Parameters:**
- `name` (required, string) - Pack name

**Request Body:**
```json
{
  "vars": {
    "projectName": "MyApp",
    "language": "TypeScript"
  },
  "maxTokens": 8000
}
```

**Response:** Same as compose endpoint

**Example:**
```bash
curl -X POST http://localhost:4971/v1/packs/web-app-starter \
  -H "Content-Type: application/json" \
  -d '{"vars": {"projectName": "MyApp"}}'
```

---

### 6. Rebuild Index

Trigger index rebuild.

**Endpoint:** `POST /v1/index/rebuild`

**Request Body:**
```json
{
  "full": true
}
```

**Fields:**
- `full` (optional, boolean) - Full rebuild vs incremental (default: true)

**Response:**
```json
{
  "status": "started",
  "full": true
}
```

**Note:** Rebuild runs asynchronously. Use `/v1/index/status` to check progress.

**Example:**
```bash
curl -X POST http://localhost:4971/v1/index/rebuild \
  -H "Content-Type: application/json" \
  -d '{"full": true}'
```

---

### 7. Index Status

Get index statistics and status.

**Endpoint:** `GET /v1/index/status`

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

**Example:**
```bash
curl http://localhost:4971/v1/index/status
```

---

## Rate Limiting

Default: 100 requests per minute per IP

Headers included in responses:
- `X-RateLimit-Limit: 100`
- `X-RateLimit-Remaining: 95`
- `X-RateLimit-Reset: 1634567890`

When limit exceeded:
- Status: `429 Too Many Requests`
- Body: `{"error": "Too many requests"}`

Configure rate limit:
```bash
acs --rate-limit 200
```

---

## Examples

### Complete Workflow

1. **Check health:**
```bash
curl http://localhost:4971/v1/health
```

2. **Search for items:**
```bash
curl "http://localhost:4971/v1/search?q=authentication&type=memory&limit=5"
```

3. **Get specific item:**
```bash
curl http://localhost:4971/v1/items/auth-basics
```

4. **Compose items:**
```bash
curl -X POST http://localhost:4971/v1/compose \
  -H "Content-Type: application/json" \
  -d '{"ids": ["auth-basics", "jwt-implementation"]}'
```

5. **Check index status:**
```bash
curl http://localhost:4971/v1/index/status
```

### With Authentication

```bash
TOKEN="your-secret-token"

curl http://localhost:4971/v1/search?q=test \
  -H "Authorization: Bearer $TOKEN"
```

---

## Client Libraries

### JavaScript/TypeScript

```typescript
const ACS_URL = 'http://localhost:4971';
const TOKEN = 'your-token';

async function search(query: string) {
  const response = await fetch(`${ACS_URL}/v1/search?q=${encodeURIComponent(query)}`, {
    headers: {
      'Authorization': `Bearer ${TOKEN}`
    }
  });
  return response.json();
}

async function compose(ids: string[], vars?: Record<string, string>) {
  const response = await fetch(`${ACS_URL}/v1/compose`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${TOKEN}`
    },
    body: JSON.stringify({ ids, vars })
  });
  return response.json();
}
```

### Python

```python
import requests

ACS_URL = 'http://localhost:4971'
TOKEN = 'your-token'

def search(query):
    response = requests.get(
        f'{ACS_URL}/v1/search',
        params={'q': query},
        headers={'Authorization': f'Bearer {TOKEN}'}
    )
    return response.json()

def compose(ids, vars=None):
    response = requests.post(
        f'{ACS_URL}/v1/compose',
        json={'ids': ids, 'vars': vars or {}},
        headers={'Authorization': f'Bearer {TOKEN}'}
    )
    return response.json()
```

---

## OpenAPI Specification

Download the complete OpenAPI 3.1 specification:
```bash
curl http://localhost:4971/openapi.json
```

Use with tools like:
- Postman (import OpenAPI spec)
- Swagger UI
- Insomnia
- API testing frameworks
