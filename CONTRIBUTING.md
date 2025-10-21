# Contributing to Arsenal Context Server

Thank you for your interest in contributing to Arsenal Context Server! This document provides guidelines and instructions for contributing.

## Code of Conduct

Be respectful, constructive, and professional in all interactions.

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Git installed
- Familiarity with TypeScript, Express, and SQLite

### Setup Development Environment

```bash
# Clone the repository
git clone https://github.com/example/arsenal-context-server.git
cd arsenal-context-server

# Install dependencies
npm install

# Run tests
npm test

# Start development server
npm run dev -- --dir ~/test-arsenals
```

## Development Workflow

### 1. Create a Branch

```bash
git checkout -b feature/your-feature-name
# or
git checkout -b fix/bug-description
```

### 2. Make Changes

- Write clean, readable code
- Follow existing code style
- Add comments for complex logic
- Update TypeScript types as needed

### 3. Write Tests

**Required:** All changes must include tests.

```bash
# Run specific test file
npm test -- tests/your-test.test.ts

# Run all tests
npm test

# Run with coverage
npm run test:coverage
```

**Test Coverage Requirements:**
- New code must have >80% coverage
- Integration tests for API changes
- Unit tests for business logic
- Performance tests for optimization work

### 4. Update Documentation

If your changes affect:
- **API**: Update `docs/API_REFERENCE.md`
- **Configuration**: Update README and `docs/DEPLOYMENT_GUIDE.md`
- **Architecture**: Update `docs/ARCHITECTURE.md`
- **API spec**: Update `API_SPEC.yaml`
- **Samples**: Update files in `samples/`

### 5. Run Quality Checks

```bash
# Lint code
npm run lint

# Fix lint issues
npm run lint:fix

# Check formatting
npm run format:check

# Fix formatting
npm run format

# Build
npm run build
```

### 6. Commit Changes

Use conventional commit messages:

```bash
git commit -m "feat: add vector search support"
git commit -m "fix: resolve circular dependency in DAG"
git commit -m "docs: update API reference for new endpoint"
git commit -m "test: add integration tests for packs"
git commit -m "perf: optimize search query performance"
```

**Commit Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `test`: Test additions/changes
- `perf`: Performance improvements
- `refactor`: Code refactoring
- `style`: Code style changes (formatting, etc.)
- `chore`: Build process, dependencies, etc.

### 7. Push and Create Pull Request

```bash
git push origin feature/your-feature-name
```

Then create a Pull Request on GitHub.

## Pull Request Guidelines

### PR Checklist

- [ ] Code follows project style
- [ ] All tests pass
- [ ] New tests added for new features/fixes
- [ ] Coverage remains >80%
- [ ] Documentation updated
- [ ] API spec updated (if API changes)
- [ ] Sample responses updated (if applicable)
- [ ] CHANGELOG.md updated
- [ ] No console.log or debug code
- [ ] No sensitive data in code/tests

### PR Description

Include:
1. **What** - Brief description of changes
2. **Why** - Motivation for changes
3. **How** - Implementation approach
4. **Testing** - How you tested the changes
5. **Breaking Changes** - If any, describe migration path

## Code Style Guidelines

### TypeScript

- Use TypeScript strict mode
- Prefer `const` over `let`
- Use meaningful variable names
- Avoid `any` type (use `unknown` instead)
- Export types from `types/index.ts`

### Formatting

- Use Prettier for formatting (automatic)
- 2 spaces for indentation
- Single quotes for strings
- Semicolons required
- 100 character line length

### Naming Conventions

- **Files**: kebab-case (e.g., `search-engine.ts`)
- **Classes**: PascalCase (e.g., `SearchEngine`)
- **Functions**: camelCase (e.g., `searchItems`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `MAX_RETRIES`)
- **Interfaces/Types**: PascalCase (e.g., `ArsenalItem`)

### Error Handling

- Use try-catch for async operations
- Log errors with context
- Return meaningful error messages
- Don't expose internal details to clients

### Comments

- Use JSDoc for public APIs
- Comment complex logic
- Explain "why" not "what"
- Keep comments up-to-date

## Testing Guidelines

### Test Structure

```typescript
describe('Component Name', () => {
  beforeEach(() => {
    // Setup
  });

  afterEach(() => {
    // Cleanup
  });

  it('should do something specific', () => {
    // Arrange
    const input = ...;

    // Act
    const result = fn(input);

    // Assert
    expect(result).toBe(expected);
  });
});
```

### Test Types

1. **Unit Tests**: Test individual functions/classes
2. **Integration Tests**: Test API endpoints end-to-end
3. **Performance Tests**: Verify latency targets

### Mocking

- Mock external dependencies
- Use real database for integration tests
- Clean up test data

## Documentation Guidelines

### API Documentation

```markdown
## Endpoint Name

**Method:** GET/POST
**Path:** /v1/endpoint

**Description:** Brief description

**Parameters:**
- `param` (type, required/optional) - Description

**Response:**
```json
{
  "example": "response"
}
```

**Example:**
```bash
curl http://localhost:4971/v1/endpoint
```
```

### Code Documentation

```typescript
/**
 * Brief description of function
 *
 * @param input - Description of parameter
 * @returns Description of return value
 * @throws ErrorType if condition
 */
function example(input: string): Result {
  // Implementation
}
```

## Release Process

### Version Numbering

Follow Semantic Versioning (semver):
- **Major** (1.0.0): Breaking changes
- **Minor** (0.1.0): New features (backward compatible)
- **Patch** (0.0.1): Bug fixes

### Release Steps

1. Update version in `package.json`
2. Update `CHANGELOG.md`
3. Create git tag: `git tag v0.1.0`
4. Push tag: `git push origin v0.1.0`
5. GitHub Actions will handle the rest

## Getting Help

- **Questions**: Open a GitHub Discussion
- **Bugs**: Open a GitHub Issue
- **Features**: Open a Feature Request Issue
- **Security**: Email security@example.com (private)

## Resources

- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Express Documentation](https://expressjs.com/)
- [SQLite FTS5](https://www.sqlite.org/fts5.html)
- [Vitest Documentation](https://vitest.dev/)

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
