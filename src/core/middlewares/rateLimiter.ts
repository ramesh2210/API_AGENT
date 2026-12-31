import { Request, Response, NextFunction } from 'express';
import logger from '../../infrastructure/logging/Logger';

/**
 * Phase 12: Rate limiting middleware
 * Simple in-memory rate limiter (for production, use Redis-backed limiter)
 */

interface RateLimitConfig {
  windowMs: number; // Time window in milliseconds
  maxRequests: number; // Max requests per window
  message?: string;
  statusCode?: number;
}

interface ClientRecord {
  count: number;
  resetTime: number;
}

const clients = new Map<string, ClientRecord>();

/**
 * Create rate limiting middleware
 */
export function rateLimiter(config: RateLimitConfig) {
  const {
    windowMs,
    maxRequests,
    message = 'Too many requests, please try again later',
    statusCode = 429,
  } = config;

  return (req: Request, res: Response, next: NextFunction): void => {
    const clientId = getClientIdentifier(req);
    const now = Date.now();

    // Clean up expired entries periodically
    if (Math.random() < 0.01) {
      cleanupExpiredEntries(now);
    }

    let client = clients.get(clientId);

    // Initialize or reset if window expired
    if (!client || now >= client.resetTime) {
      client = {
        count: 0,
        resetTime: now + windowMs,
      };
      clients.set(clientId, client);
    }

    client.count++;

    // Add rate limit headers
    res.setHeader('X-RateLimit-Limit', maxRequests.toString());
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - client.count).toString());
    res.setHeader('X-RateLimit-Reset', new Date(client.resetTime).toISOString());

    if (client.count > maxRequests) {
      logger.warn('Rate limit exceeded', {
        clientId,
        count: client.count,
        maxRequests,
        path: req.path,
      });

      res.status(statusCode).json({
        error: 'Rate limit exceeded',
        message,
        retryAfter: new Date(client.resetTime).toISOString(),
      });
      return;
    }

    next();
  };
}

/**
 * Get client identifier (IP or auth token)
 */
function getClientIdentifier(req: Request): string {
  // Prefer authenticated user ID if available
  const userId = (req as any).user?.id;
  if (userId) {
    return `user:${userId}`;
  }

  // Fall back to IP address
  const forwarded = req.headers['x-forwarded-for'];
  const ip = forwarded
    ? (Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0])
    : req.socket.remoteAddress || 'unknown';

  return `ip:${ip}`;
}

/**
 * Clean up expired rate limit entries
 */
function cleanupExpiredEntries(now: number): void {
  let cleaned = 0;
  for (const [clientId, record] of clients.entries()) {
    if (now >= record.resetTime) {
      clients.delete(clientId);
      cleaned++;
    }
  }
  if (cleaned > 0) {
    logger.debug('Cleaned up expired rate limit entries', { count: cleaned });
  }
}

/**
 * Preset rate limiters for common use cases
 */
export const rateLimiters = {
  // Strict limit for expensive operations
  strict: rateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 10,
    message: 'Too many requests for this operation',
  }),

  // Moderate limit for normal API usage
  moderate: rateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 60,
  }),

  // Lenient limit for read operations
  lenient: rateLimiter({
    windowMs: 60 * 1000, // 1 minute
    maxRequests: 120,
  }),

  // Very strict for auth/sensitive operations
  auth: rateLimiter({
    windowMs: 15 * 60 * 1000, // 15 minutes
    maxRequests: 5,
    message: 'Too many authentication attempts',
  }),
};
