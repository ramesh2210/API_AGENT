import { Request, Response, NextFunction } from 'express';
import { ValidationError } from '../errors/ValidationError';
import logger from '../../infrastructure/logging/Logger';

/**
 * Phase 12: Request size limiting middleware
 */

interface SizeLimitConfig {
  maxBodySize: number; // in bytes
  maxFileSize?: number; // in bytes, for file uploads
  message?: string;
}

/**
 * Middleware to enforce request body size limits
 */
export function requestSizeLimit(config: SizeLimitConfig) {
  const {
    maxBodySize,
    maxFileSize,
    message = 'Request body too large',
  } = config;

  return (req: Request, res: Response, next: NextFunction): void => {
    // Get content length from headers
    const contentLength = parseInt(req.headers['content-length'] || '0', 10);

    // Check file upload size
    if (req.headers['content-type']?.includes('multipart/form-data')) {
      const limit = maxFileSize || maxBodySize;
      if (contentLength > limit) {
        logger.warn('File upload size limit exceeded', {
          contentLength,
          limit,
          path: req.path,
        });

        res.status(413).json({
          error: 'Payload too large',
          message: `File size exceeds limit of ${formatBytes(limit)}`,
          maxSize: limit,
        });
        return;
      }
    } else {
      // Check regular body size
      if (contentLength > maxBodySize) {
        logger.warn('Request body size limit exceeded', {
          contentLength,
          maxBodySize,
          path: req.path,
        });

        res.status(413).json({
          error: 'Payload too large',
          message: `Request body exceeds limit of ${formatBytes(maxBodySize)}`,
          maxSize: maxBodySize,
        });
        return;
      }
    }

    next();
  };
}

/**
 * Format bytes to human-readable string
 */
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';

  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}

/**
 * Preset size limiters for common use cases
 */
export const sizeLimiters = {
  // Strict limit for JSON payloads
  json: requestSizeLimit({
    maxBodySize: 1024 * 1024, // 1MB
    message: 'JSON payload too large',
  }),

  // Moderate limit for API requests
  api: requestSizeLimit({
    maxBodySize: 5 * 1024 * 1024, // 5MB
  }),

  // For spec file uploads
  specUpload: requestSizeLimit({
    maxBodySize: 10 * 1024 * 1024, // 10MB
    maxFileSize: 10 * 1024 * 1024, // 10MB
    message: 'OpenAPI spec file too large',
  }),

  // For test generation (may include large specs)
  testGen: requestSizeLimit({
    maxBodySize: 15 * 1024 * 1024, // 15MB
  }),
};
