import pino from 'pino';
import { ACSConfig } from '../types';

let logger: pino.Logger;

/**
 * Initialize logger with configuration
 */
export function initializeLogger(config: ACSConfig): void {
  logger = pino({
    level: config.logLevel,
    transport:
      process.env.NODE_ENV !== 'production'
        ? {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'HH:MM:ss',
              ignore: 'pid,hostname',
            },
          }
        : undefined,
    redact: {
      paths: ['req.headers.authorization', 'authToken', 'vars.password', 'vars.secret'],
      remove: true,
    },
  });
}

/**
 * Get logger instance
 */
export function getLogger(): pino.Logger {
  if (!logger) {
    // Fallback logger if not initialized
    logger = pino({ level: 'info' });
  }
  return logger;
}
