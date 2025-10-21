import { Request, Response, NextFunction } from 'express';
import { ACSConfig } from '../types';
import { getLogger } from '../utils/logger';

const logger = getLogger();

/**
 * Authentication middleware
 */
export function authMiddleware(config: ACSConfig) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Dev mode - no auth required
    if (config.authMode === 'dev') {
      return next();
    }

    // Token mode - check Bearer token
    if (config.authMode === 'token') {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        logger.warn({ path: req.path }, 'Missing or invalid authorization header');
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.substring(7);
      if (token !== config.authToken) {
        logger.warn({ path: req.path }, 'Invalid token');
        return res.status(401).json({ error: 'Unauthorized' });
      }

      return next();
    }

    // RBAC mode - TODO: implement role-based access
    logger.error('RBAC mode not implemented');
    return res.status(501).json({ error: 'RBAC mode not implemented' });
  };
}

/**
 * Request logging middleware
 */
export function requestLogger() {
  return (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      logger.info(
        {
          method: req.method,
          path: req.path,
          status: res.statusCode,
          duration,
        },
        'Request completed'
      );
    });

    next();
  };
}

/**
 * Rate limiting middleware
 */
export function rateLimiter(config: ACSConfig) {
  const requests = new Map<string, number[]>();
  const windowMs = 60000; // 1 minute
  const maxRequests = config.rateLimit || 100;

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    const now = Date.now();

    // Get or create request log for IP
    if (!requests.has(ip)) {
      requests.set(ip, []);
    }

    const ipRequests = requests.get(ip)!;

    // Remove old requests outside window
    const filtered = ipRequests.filter((time) => now - time < windowMs);
    requests.set(ip, filtered);

    // Check rate limit
    if (filtered.length >= maxRequests) {
      logger.warn({ ip, count: filtered.length }, 'Rate limit exceeded');
      return res.status(429).json({ error: 'Too many requests' });
    }

    // Add current request
    filtered.push(now);

    next();
  };
}

/**
 * Error handling middleware
 */
export function errorHandler() {
  return (err: Error, req: Request, res: Response, next: NextFunction) => {
    logger.error({ error: err, path: req.path }, 'Unhandled error');

    res.status(500).json({
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'development' ? err.message : undefined,
    });
  };
}

/**
 * Security headers middleware
 */
export function securityHeaders() {
  return (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'");
    next();
  };
}
