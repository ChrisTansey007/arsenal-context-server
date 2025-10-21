#!/usr/bin/env node

import { startServer } from './index';
import { ACSConfig } from './types';

/**
 * Parse CLI arguments
 */
function parseArgs(): Partial<ACSConfig> {
  const args = process.argv.slice(2);
  const config: Partial<ACSConfig> = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case '--bind':
        config.bind = args[++i];
        break;
      case '--dir':
        config.arsenalsDir = args[++i];
        break;
      case '--auth-mode':
        config.authMode = args[++i] as any;
        break;
      case '--auth-token':
        config.authToken = args[++i];
        break;
      case '--log-level':
        config.logLevel = args[++i] as any;
        break;
      case '--db-path':
        config.dbPath = args[++i];
        break;
      case '--no-watch':
        config.indexWatch = false;
        break;
      case '--vector':
        config.vectorEnabled = true;
        break;
      case '--cache-size':
        config.cacheSize = parseInt(args[++i], 10);
        break;
      case '--rate-limit':
        config.rateLimit = parseInt(args[++i], 10);
        break;
      case '--help':
        printHelp();
        process.exit(0);
        break;
      case '--version':
        console.log('0.1.0');
        process.exit(0);
        break;
      default:
        console.error(`Unknown argument: ${arg}`);
        printHelp();
        process.exit(1);
    }
  }

  return config;
}

/**
 * Print help message
 */
function printHelp() {
  console.log(`
Arsenal Context Server (ACS) v0.1.0

USAGE:
  acs [OPTIONS]

OPTIONS:
  --bind <address>        Server bind address (default: 127.0.0.1:4971)
  --dir <path>            Arsenal content directory (required)
  --auth-mode <mode>      Authentication mode: dev, token, rbac (default: dev)
  --auth-token <token>    Bearer token for authentication (token mode)
  --log-level <level>     Log level: debug, info, warn, error (default: info)
  --db-path <path>        Database file path (default: ./acs.db)
  --no-watch              Disable file watching
  --vector                Enable vector search
  --cache-size <MB>       Cache size in MB (default: 100)
  --rate-limit <num>      Rate limit per minute (default: 100)
  --help                  Show this help message
  --version               Show version

EXAMPLES:
  # Start with default settings
  acs --dir ~/arsenals

  # Start with custom bind address
  acs --bind 0.0.0.0:8080 --dir ~/arsenals

  # Start with token authentication
  acs --dir ~/arsenals --auth-mode token --auth-token secret123

  # Start with custom database path
  acs --dir ~/arsenals --db-path /var/lib/acs/acs.db

ENVIRONMENT VARIABLES:
  ACS_BIND              Same as --bind
  ACS_ARSENALS_DIR      Same as --dir
  ACS_AUTH_MODE         Same as --auth-mode
  ACS_AUTH_TOKEN        Same as --auth-token
  ACS_LOG_LEVEL         Same as --log-level
  ACS_DB_PATH           Same as --db-path
  ACS_INDEX_WATCH       Enable/disable watching (true/false)
  ACS_VECTOR_ENABLED    Enable/disable vector search (true/false)
  ACS_CACHE_SIZE        Same as --cache-size
  ACS_RATE_LIMIT        Same as --rate-limit

CONFIG FILES:
  .windsurf/acs.json    Project configuration
  ~/.arsenal/acs.json   User configuration

For more information, visit: https://github.com/example/arsenal-context-server
  `);
}

// Run CLI
const config = parseArgs();
startServer(config).catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
