import Joi from 'joi';
import { ValidationError } from '../../core/errors/ValidationError';

/**
 * Phase 12: Joi-based validation schemas for environment endpoints
 */

/**
 * Auth config schema (supports multiple auth types)
 */
const authConfigSchema = Joi.object({
  type: Joi.string()
    .valid('none', 'basic', 'bearer', 'apiKey', 'oauth2')
    .default('none')
    .messages({
      'any.only': 'auth type must be one of: none, basic, bearer, apiKey, oauth2',
    }),
  username: Joi.when('type', {
    is: 'basic',
    then: Joi.string().required(),
    otherwise: Joi.forbidden(),
  }),
  password: Joi.when('type', {
    is: 'basic',
    then: Joi.string().required(),
    otherwise: Joi.forbidden(),
  }),
  token: Joi.when('type', {
    is: Joi.alternatives().try('bearer', 'apiKey'),
    then: Joi.string().required(),
    otherwise: Joi.forbidden(),
  }),
  headerName: Joi.when('type', {
    is: 'apiKey',
    then: Joi.string().default('X-API-Key'),
    otherwise: Joi.forbidden(),
  }),
  clientId: Joi.when('type', {
    is: 'oauth2',
    then: Joi.string().required(),
    otherwise: Joi.forbidden(),
  }),
  clientSecret: Joi.when('type', {
    is: 'oauth2',
    then: Joi.string().required(),
    otherwise: Joi.forbidden(),
  }),
  tokenUrl: Joi.when('type', {
    is: 'oauth2',
    then: Joi.string().uri().required(),
    otherwise: Joi.forbidden(),
  }),
}).optional();

/**
 * Create environment request schema
 */
const createEnvironmentRequestSchema = Joi.object({
  specId: Joi.string()
    .trim()
    .min(1)
    .max(256)
    .required()
    .messages({
      'string.empty': 'specId cannot be empty',
      'string.max': 'specId cannot exceed 256 characters',
      'any.required': 'specId is required',
    }),
  name: Joi.string()
    .trim()
    .min(1)
    .max(128)
    .pattern(/^[a-zA-Z0-9-_]+$/)
    .required()
    .messages({
      'string.empty': 'name cannot be empty',
      'string.max': 'name cannot exceed 128 characters',
      'string.pattern.base': 'name can only contain alphanumeric characters, hyphens, and underscores',
      'any.required': 'name is required',
    }),
  baseUrl: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .required()
    .messages({
      'string.uri': 'baseUrl must be a valid HTTP or HTTPS URL',
      'any.required': 'baseUrl is required',
    }),
  defaultHeaders: Joi.object()
    .pattern(
      Joi.string(),
      Joi.string()
    )
    .default({})
    .messages({
      'object.base': 'defaultHeaders must be an object with string keys and values',
    }),
  authConfig: authConfigSchema,
  description: Joi.string()
    .trim()
    .max(500)
    .optional()
    .messages({
      'string.max': 'description cannot exceed 500 characters',
    }),
});

/**
 * Update environment request schema
 */
const updateEnvironmentRequestSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(128)
    .pattern(/^[a-zA-Z0-9-_]+$/)
    .optional()
    .messages({
      'string.empty': 'name cannot be empty',
      'string.max': 'name cannot exceed 128 characters',
      'string.pattern.base': 'name can only contain alphanumeric characters, hyphens, and underscores',
    }),
  baseUrl: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .optional()
    .messages({
      'string.uri': 'baseUrl must be a valid HTTP or HTTPS URL',
    }),
  defaultHeaders: Joi.object()
    .pattern(
      Joi.string(),
      Joi.string()
    )
    .optional()
    .messages({
      'object.base': 'defaultHeaders must be an object with string keys and values',
    }),
  authConfig: authConfigSchema,
  description: Joi.string()
    .trim()
    .max(500)
    .optional()
    .messages({
      'string.max': 'description cannot exceed 500 characters',
    }),
}).min(1).messages({
  'object.min': 'At least one field must be provided for update',
});

/**
 * Environment ID parameter schema
 */
const envIdParamSchema = Joi.string()
  .trim()
  .min(1)
  .max(256)
  .required()
  .messages({
    'string.empty': 'envId cannot be empty',
    'string.max': 'envId cannot exceed 256 characters',
    'any.required': 'envId is required',
  });

/**
 * Validate create environment request
 */
export function validateCreateEnvironmentRequest(data: any): void {
  const { error } = createEnvironmentRequestSchema.validate(data, { abortEarly: false });
  if (error) {
    const messages = error.details.map((detail) => detail.message);
    throw new ValidationError(`Validation failed: ${messages.join('; ')}`);
  }
}

/**
 * Validate update environment request
 */
export function validateUpdateEnvironmentRequest(data: any): void {
  const { error } = updateEnvironmentRequestSchema.validate(data, { abortEarly: false });
  if (error) {
    const messages = error.details.map((detail) => detail.message);
    throw new ValidationError(`Validation failed: ${messages.join('; ')}`);
  }
}

/**
 * Validate environment ID parameter
 */
export function validateEnvId(envId: any): void {
  const { error} = envIdParamSchema.validate(envId);
  if (error) {
    throw new ValidationError(error.message);
  }
}

/**
 * Validate spec ID for environment listing
 */
export function validateSpecIdForEnvList(specId: any): void {
  const schema = Joi.string().trim().min(1).max(256).required();
  const { error } = schema.validate(specId);
  if (error) {
    throw new ValidationError(error.message);
  }
}
