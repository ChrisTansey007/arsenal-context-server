import matter from 'gray-matter';
import { readFileSync } from 'fs';
import { ArsenalItem, ArsenalItemType } from '../types';

/**
 * Parse Arsenal item from file
 */
export function parseArsenalItem(filePath: string): ArsenalItem | null {
  try {
    const content = readFileSync(filePath, 'utf-8');
    const ext = filePath.split('.').pop()?.toLowerCase();

    // Determine parser based on file extension
    if (ext === 'md') {
      return parseMarkdownItem(filePath, content);
    } else if (['sh', 'bash', 'py', 'js', 'ts'].includes(ext || '')) {
      return parseScriptItem(filePath, content);
    }

    return null;
  } catch (error) {
    console.error(`Failed to parse ${filePath}:`, error);
    return null;
  }
}

/**
 * Parse markdown file with front-matter
 */
function parseMarkdownItem(filePath: string, content: string): ArsenalItem | null {
  try {
    const parsed = matter(content);
    const { data, content: body } = parsed;

    // Validate required fields
    if (!data.id || !data.type || !data.title) {
      console.warn(`Missing required fields in ${filePath}`);
      return null;
    }

    // Normalize type
    const type = normalizeType(data.type);
    if (!type) {
      console.warn(`Invalid type "${data.type}" in ${filePath}`);
      return null;
    }

    return {
      id: normalizeId(data.id),
      type,
      title: data.title,
      tags: Array.isArray(data.tags) ? data.tags : [],
      modified: data.modified || new Date().toISOString(),
      path: filePath,
      body: body.trim(),
      metadata: extractMetadata(data),
    };
  } catch (error) {
    console.error(`Failed to parse markdown ${filePath}:`, error);
    return null;
  }
}

/**
 * Parse script file with comment-based front-matter
 */
function parseScriptItem(filePath: string, content: string): ArsenalItem | null {
  try {
    // Extract front-matter from comments
    const commentPattern = /^(?:#|\/\/)\s*---\s*\n((?:(?:#|\/\/).*\n)*?)(?:#|\/\/)\s*---\s*\n/m;
    const match = content.match(commentPattern);

    if (!match) {
      return null;
    }

    // Parse YAML from comments
    const yamlContent = match[1]
      .split('\n')
      .map((line) => line.replace(/^(?:#|\/\/)\s*/, ''))
      .join('\n');

    const parsed = matter(`---\n${yamlContent}---\n`);
    const { data } = parsed;

    // Remove front-matter from body
    const body = content.replace(commentPattern, '').trim();

    // Validate required fields
    if (!data.id || !data.title) {
      console.warn(`Missing required fields in ${filePath}`);
      return null;
    }

    return {
      id: normalizeId(data.id),
      type: 'script',
      title: data.title,
      tags: Array.isArray(data.tags) ? data.tags : [],
      modified: data.modified || new Date().toISOString(),
      path: filePath,
      body,
      metadata: extractMetadata(data),
    };
  } catch (error) {
    console.error(`Failed to parse script ${filePath}:`, error);
    return null;
  }
}

/**
 * Normalize item type
 */
function normalizeType(type: string): ArsenalItemType | null {
  const normalized = type.toLowerCase();
  if (['memory', 'rule', 'prompt', 'workflow', 'script'].includes(normalized)) {
    return normalized as ArsenalItemType;
  }
  return null;
}

/**
 * Normalize item ID
 */
function normalizeId(id: string): string {
  return id.trim().toLowerCase();
}

/**
 * Extract metadata from front-matter
 */
function extractMetadata(data: any): Record<string, any> {
  const metadata: Record<string, any> = {};

  // Extract common metadata fields
  if (data.vars) metadata.vars = data.vars;
  if (data.merge) metadata.merge = data.merge;
  if (data.modelHints) metadata.modelHints = data.modelHints;
  if (data.version) metadata.version = data.version;
  if (data.description) metadata.description = data.description;

  return metadata;
}
