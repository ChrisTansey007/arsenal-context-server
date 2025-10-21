---
id: create-api-endpoint
type: prompt
title: Create REST API Endpoint
tags: [api, rest, backend]
modified: 2025-10-20T12:00:00Z
version: 1
vars:
  required: [framework, method, endpoint]
  defaults:
    auth: "none"
    validation: "basic"
merge: [api-best-practices]
---

# Create REST API Endpoint

Create a ${method} endpoint for ${endpoint} using ${framework}.

## Requirements

- Framework: ${framework}
- HTTP Method: ${method}
- Endpoint path: ${endpoint}
- Authentication: ${auth}
- Input validation: ${validation}

## Implementation Guidelines

1. Define the route handler
2. Implement input validation
3. Add authentication middleware if needed
4. Handle errors appropriately
5. Return proper HTTP status codes
6. Document the endpoint

## Example Response Format

```json
{
  "success": true,
  "data": {},
  "error": null
}
```

## Testing

Include unit tests and integration tests for:
- Successful requests
- Invalid input
- Authentication failures
- Edge cases
