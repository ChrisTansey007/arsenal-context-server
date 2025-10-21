import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { ACSConfig } from '../types';
import { ConfigSchema } from './schema';

/**
 * Load configuration from multiple sources with precedence:
 * CLI flags > Environment variables > User config > Project config > Defaults
 */
export function loadConfig(cliArgs: Partial<ACSConfig> = {}): ACSConfig {
  // 1. Load project config (.windsurf/acs.json)
  const projectConfig = loadProjectConfig();

  // 2. Load user config (~/.arsenal/acs.json)
  const userConfig = loadUserConfig();

  // 3. Load environment variables
  const envConfig = loadEnvConfig();

  // 4. Merge configs with precedence
  const merged = {
    ...projectConfig,
    ...userConfig,
    ...envConfig,
    ...cliArgs,
  };

  // 5. Validate and apply defaults
  const validated = ConfigSchema.parse(merged);

  return validated;
}

/**
 * Load project configuration from .windsurf/acs.json
 */
function loadProjectConfig(): Partial<ACSConfig> {
  const projectConfigPath = join(process.cwd(), '.windsurf', 'acs.json');
  return loadJsonConfig(projectConfigPath);
}

/**
 * Load user configuration from ~/.arsenal/acs.json
 */
function loadUserConfig(): Partial<ACSConfig> {
  const userConfigPath = join(homedir(), '.arsenal', 'acs.json');
  return loadJsonConfig(userConfigPath);
}

/**
 * Load configuration from environment variables (ACS_*)
 */
function loadEnvConfig(): Partial<ACSConfig> {
  const config: Partial<ACSConfig> = {};

  if (process.env.ACS_BIND) config.bind = process.env.ACS_BIND;
  if (process.env.ACS_ARSENALS_DIR) config.arsenalsDir = process.env.ACS_ARSENALS_DIR;
  if (process.env.ACS_AUTH_MODE) config.authMode = process.env.ACS_AUTH_MODE as any;
  if (process.env.ACS_AUTH_TOKEN) config.authToken = process.env.ACS_AUTH_TOKEN;
  if (process.env.ACS_INDEX_WATCH) config.indexWatch = process.env.ACS_INDEX_WATCH === 'true';
  if (process.env.ACS_VECTOR_ENABLED)
    config.vectorEnabled = process.env.ACS_VECTOR_ENABLED === 'true';
  if (process.env.ACS_LOG_LEVEL) config.logLevel = process.env.ACS_LOG_LEVEL as any;
  if (process.env.ACS_CACHE_SIZE) config.cacheSize = parseInt(process.env.ACS_CACHE_SIZE, 10);
  if (process.env.ACS_DB_PATH) config.dbPath = process.env.ACS_DB_PATH;
  if (process.env.ACS_RATE_LIMIT) config.rateLimit = parseInt(process.env.ACS_RATE_LIMIT, 10);

  return config;
}

/**
 * Load configuration from JSON file
 */
function loadJsonConfig(path: string): Partial<ACSConfig> {
  if (!existsSync(path)) {
    return {};
  }

  try {
    const content = readFileSync(path, 'utf-8');
    return JSON.parse(content);
  } catch (error) {
    console.warn(`Failed to load config from ${path}:`, error);
    return {};
  }
}
