---
id: api-error-handling
type: rule
title: API Error Handling Standards
tags: [api, errors, standards]
modified: 2025-10-20T12:00:00Z
version: 1
---

# API Error Handling Standards

## Error Response Format

All API errors MUST follow this structure:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "details": {}
  }
}
```

## HTTP Status Codes

Use appropriate status codes:

- `200 OK` - Successful request
- `201 Created` - Resource created
- `400 Bad Request` - Invalid input
- `401 Unauthorized` - Missing/invalid authentication
- `403 Forbidden` - Insufficient permissions
- `404 Not Found` - Resource not found
- `422 Unprocessable Entity` - Validation failed
- `429 Too Many Requests` - Rate limit exceeded
- `500 Internal Server Error` - Server error
- `503 Service Unavailable` - Service down

## Error Codes

Define clear error codes:

- `VALIDATION_ERROR` - Input validation failed
- `AUTH_REQUIRED` - Authentication required
- `AUTH_INVALID` - Invalid credentials
- `RESOURCE_NOT_FOUND` - Resource doesn't exist
- `RATE_LIMIT_EXCEEDED` - Too many requests
- `INTERNAL_ERROR` - Unexpected server error

## Logging

- Log all errors with context
- Include request ID for tracing
- Never expose sensitive data in error messages
- Redact passwords, tokens, etc.

## Client-Facing Messages

- Be helpful but not revealing
- Don't expose internal system details
- Provide actionable guidance
- Use consistent language
