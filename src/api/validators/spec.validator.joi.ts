import Joi from 'joi';
import { ValidationError } from '../../core/errors/ValidationError';

/**
 * Phase 12: Joi-based validation schemas for spec endpoints
 */

/**
 * Source type schemas
 */
const urlSourceSchema = Joi.object({
  type: Joi.string().valid('url').required(),
  url: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required()
    .messages({
      'string.uri': 'url must be a valid HTTP or HTTPS URL',
      'any.required': 'url is required when type is "url"',
    }),
});

const fileSourceSchema = Joi.object({
  type: Joi.string().valid('file').required(),
  path: Joi.string()
    .trim()
    .min(1)
    .max(1024)
    .required()
    .messages({
      'string.empty': 'path cannot be empty',
      'string.max': 'path cannot exceed 1024 characters',
      'any.required': 'path is required when type is "file"',
    }),
});

const gitSourceSchema = Joi.object({
  type: Joi.string().valid('git').required(),
  repo: Joi.string()
    .trim()
    .min(1)
    .required()
    .messages({
      'string.empty': 'repo cannot be empty',
      'any.required': 'repo is required when type is "git"',
    }),
  ref: Joi.string()
    .trim()
    .min(1)
    .default('main')
    .messages({
      'string.empty': 'ref cannot be empty',
    }),
  filePath: Joi.string()
    .trim()
    .min(1)
    .required()
    .messages({
      'string.empty': 'filePath cannot be empty',
      'any.required': 'filePath is required when type is "git"',
    }),
});

/**
 * Import spec request schema
 */
const importSpecRequestSchema = Joi.object({
  source: Joi.alternatives()
    .try(urlSourceSchema, fileSourceSchema, gitSourceSchema)
    .required()
    .messages({
      'alternatives.match': 'source must be a valid url, file, or git source',
      'any.required': 'source is required',
    }),
});

/**
 * Validate spec request schema
 */
const validateSpecRequestSchema = Joi.object({
  specId: Joi.string()
    .trim()
    .min(1)
    .max(256)
    .messages({
      'string.empty': 'specId cannot be empty',
      'string.max': 'specId cannot exceed 256 characters',
    }),
  content: Joi.string()
    .trim()
    .min(1)
    .max(10485760) // 10MB max
    .messages({
      'string.empty': 'content cannot be empty',
      'string.max': 'content cannot exceed 10MB',
    }),
}).xor('specId', 'content').messages({
  'object.xor': 'Exactly one of specId or content must be provided',
});

/**
 * Spec ID parameter schema
 */
const specIdParamSchema = Joi.string()
  .trim()
  .min(1)
  .max(256)
  .required()
  .messages({
    'string.empty': 'specId cannot be empty',
    'string.max': 'specId cannot exceed 256 characters',
    'any.required': 'specId is required',
  });

/**
 * Validate import spec request
 */
export function validateImportSpecRequest(data: any): void {
  const { error } = importSpecRequestSchema.validate(data, { abortEarly: false });
  if (error) {
    const messages = error.details.map((detail) => detail.message);
    throw new ValidationError(`Validation failed: ${messages.join('; ')}`);
  }
}

/**
 * Validate spec validation request
 */
export function validateSpecValidationRequest(data: any): void {
  const { error } = validateSpecRequestSchema.validate(data, { abortEarly: false });
  if (error) {
    const messages = error.details.map((detail) => detail.message);
    throw new ValidationError(`Validation failed: ${messages.join('; ')}`);
  }
}

/**
 * Validate spec ID parameter
 */
export function validateSpecId(specId: any): void {
  const { error } = specIdParamSchema.validate(specId);
  if (error) {
    throw new ValidationError(error.message);
  }
}

/**
 * List specs query schema (for pagination)
 */
const listSpecsQuerySchema = Joi.object({
  limit: Joi.number()
    .integer()
    .min(1)
    .max(100)
    .default(50)
    .messages({
      'number.min': 'limit must be at least 1',
      'number.max': 'limit cannot exceed 100',
    }),
  offset: Joi.number()
    .integer()
    .min(0)
    .default(0)
    .messages({
      'number.min': 'offset must be at least 0',
    }),
});

/**
 * Validate list specs query parameters
 */
export function validateListSpecsQuery(query: any): void {
  const { error } = listSpecsQuerySchema.validate(query, { abortEarly: false });
  if (error) {
    const messages = error.details.map((detail) => detail.message);
    throw new ValidationError(`Validation failed: ${messages.join('; ')}`);
  }
}
