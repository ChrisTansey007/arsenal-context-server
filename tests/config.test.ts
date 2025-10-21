import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { loadConfig } from '../src/config/loader';
import { writeFileSync, mkdirSync, rmSync } from 'fs';
import { join } from 'path';

const TEST_DIR = join(__dirname, 'tmp-config-test');

beforeEach(() => {
  mkdirSync(TEST_DIR, { recursive: true });
  process.chdir(TEST_DIR);
  
  // Clear environment variables
  delete process.env.ACS_BIND;
  delete process.env.ACS_ARSENALS_DIR;
  delete process.env.ACS_AUTH_MODE;
});

afterEach(() => {
  rmSync(TEST_DIR, { recursive: true, force: true });
});

describe('Configuration Loader', () => {
  it('should load with default values', () => {
    const config = loadConfig({ arsenalsDir: './test-arsenals' });

    expect(config.bind).toBe('127.0.0.1:4971');
    expect(config.authMode).toBe('dev');
    expect(config.indexWatch).toBe(true);
    expect(config.logLevel).toBe('info');
    expect(config.cacheSize).toBe(100);
    expect(config.rateLimit).toBe(100);
  });

  it('should override with environment variables', () => {
    process.env.ACS_BIND = '0.0.0.0:8080';
    process.env.ACS_AUTH_MODE = 'token';
    process.env.ACS_AUTH_TOKEN = 'secret123';

    const config = loadConfig({ arsenalsDir: './test-arsenals' });

    expect(config.bind).toBe('0.0.0.0:8080');
    expect(config.authMode).toBe('token');
    expect(config.authToken).toBe('secret123');
  });

  it('should override with CLI arguments', () => {
    process.env.ACS_BIND = '0.0.0.0:8080';

    const config = loadConfig({
      arsenalsDir: './test-arsenals',
      bind: '127.0.0.1:4971',
      authMode: 'token',
    });

    // CLI args should override env vars
    expect(config.bind).toBe('127.0.0.1:4971');
    expect(config.authMode).toBe('token');
  });

  it('should load from project config file', () => {
    mkdirSync(join(TEST_DIR, '.windsurf'), { recursive: true });
    writeFileSync(
      join(TEST_DIR, '.windsurf', 'acs.json'),
      JSON.stringify({
        bind: '127.0.0.1:5000',
        arsenalsDir: './project-arsenals',
        logLevel: 'debug',
      })
    );

    const config = loadConfig();

    expect(config.bind).toBe('127.0.0.1:5000');
    expect(config.arsenalsDir).toBe('./project-arsenals');
    expect(config.logLevel).toBe('debug');
  });

  it('should handle boolean environment variables', () => {
    process.env.ACS_INDEX_WATCH = 'false';
    process.env.ACS_VECTOR_ENABLED = 'true';

    const config = loadConfig({ arsenalsDir: './test-arsenals' });

    expect(config.indexWatch).toBe(false);
    expect(config.vectorEnabled).toBe(true);
  });

  it('should parse numeric environment variables', () => {
    process.env.ACS_CACHE_SIZE = '200';
    process.env.ACS_RATE_LIMIT = '500';

    const config = loadConfig({ arsenalsDir: './test-arsenals' });

    expect(config.cacheSize).toBe(200);
    expect(config.rateLimit).toBe(500);
  });

  it('should validate configuration schema', () => {
    expect(() => {
      loadConfig({
        arsenalsDir: './test-arsenals',
        authMode: 'invalid' as any,
      });
    }).toThrow();
  });
});
