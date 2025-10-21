import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { parseArsenalItem } from '../src/core/parser';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

const TEST_DIR = join(__dirname, 'tmp-parser-test');

beforeEach(() => {
  mkdirSync(TEST_DIR, { recursive: true });
});

afterEach(() => {
  rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('Parser - Markdown Files', () => {
  it('should parse valid memory item', () => {
    const filePath = join(TEST_DIR, 'test-memory.md');
    const content = `---
id: test-memory
type: memory
title: Test Memory
tags: [test, memory]
modified: 2025-10-20T12:00:00Z
version: 1
---

# Test Memory

This is a test memory item.
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeDefined();
    expect(item?.id).toBe('test-memory');
    expect(item?.type).toBe('memory');
    expect(item?.title).toBe('Test Memory');
    expect(item?.tags).toEqual(['test', 'memory']);
    expect(item?.body).toBe('# Test Memory\n\nThis is a test memory item.');
  });

  it('should parse prompt with variables', () => {
    const filePath = join(TEST_DIR, 'test-prompt.md');
    const content = `---
id: test-prompt
type: prompt
title: Test Prompt
tags: [prompt]
vars:
  required: [framework, language]
  defaults:
    style: minimal
---

Create a \${framework} app in \${language}.
Style: \${style}
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeDefined();
    expect(item?.type).toBe('prompt');
    expect(item?.metadata.vars).toBeDefined();
    expect(item?.metadata.vars.required).toEqual(['framework', 'language']);
    expect(item?.body).toContain('${framework}');
  });

  it('should parse workflow with merge dependencies', () => {
    const filePath = join(TEST_DIR, 'test-workflow.md');
    const content = `---
id: test-workflow
type: workflow
title: Test Workflow
tags: [workflow]
merge: [step1, step2, step3]
---

Workflow content
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeDefined();
    expect(item?.type).toBe('workflow');
    expect(item?.metadata.merge).toEqual(['step1', 'step2', 'step3']);
  });

  it('should normalize ID to lowercase', () => {
    const filePath = join(TEST_DIR, 'test-case.md');
    const content = `---
id: Test-MEMORY-ID
type: memory
title: Test
---

Content
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item?.id).toBe('test-memory-id');
  });

  it('should return null for missing required fields', () => {
    const filePath = join(TEST_DIR, 'invalid.md');
    const content = `---
type: memory
# Missing id and title
---

Content
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeNull();
  });

  it('should return null for invalid type', () => {
    const filePath = join(TEST_DIR, 'invalid-type.md');
    const content = `---
id: test
type: invalid-type
title: Test
---

Content
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeNull();
  });
});

describe('Parser - Script Files', () => {
  it('should parse bash script with front-matter', () => {
    const filePath = join(TEST_DIR, 'test-script.sh');
    const content = `#!/bin/bash
# ---
# id: test-script
# type: script
# title: Test Script
# tags: [bash, deploy]
# ---

echo "Deploy script"
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeDefined();
    expect(item?.type).toBe('script');
    expect(item?.id).toBe('test-script');
    expect(item?.body).toContain('echo "Deploy script"');
    expect(item?.body).not.toContain('# ---');
  });

  it('should parse python script with front-matter', () => {
    const filePath = join(TEST_DIR, 'test-script.py');
    const content = `#!/usr/bin/env python3
# ---
# id: test-python
# title: Test Python Script
# tags: [python]
# ---

print("Hello World")
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeDefined();
    expect(item?.type).toBe('script');
    expect(item?.body).toContain('print("Hello World")');
  });

  it('should parse JavaScript with comment front-matter', () => {
    const filePath = join(TEST_DIR, 'test-script.js');
    const content = `// ---
// id: test-js
// title: Test JS Script
// tags: [javascript]
// ---

console.log("Test");
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item).toBeDefined();
    expect(item?.type).toBe('script');
    expect(item?.body).toContain('console.log("Test")');
  });
});

describe('Parser - Edge Cases', () => {
  it('should handle empty tags', () => {
    const filePath = join(TEST_DIR, 'no-tags.md');
    const content = `---
id: no-tags
type: memory
title: No Tags
---

Content
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item?.tags).toEqual([]);
  });

  it('should use current timestamp if modified not provided', () => {
    const filePath = join(TEST_DIR, 'no-modified.md');
    const content = `---
id: no-modified
type: memory
title: No Modified
---

Content
`;
    writeFileSync(filePath, content);

    const item = parseArsenalItem(filePath);

    expect(item?.modified).toBeDefined();
    expect(new Date(item!.modified)).toBeInstanceOf(Date);
  });

  it('should return null for non-supported file types', () => {
    const filePath = join(TEST_DIR, 'test.txt');
    writeFileSync(filePath, 'Plain text');

    const item = parseArsenalItem(filePath);

    expect(item).toBeNull();
  });
});
