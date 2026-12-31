import Joi from 'joi';
import { ValidationError } from '../../core/errors/ValidationError';

/**
 * Phase 12: Joi-based validation schemas for execution endpoints
 */

/**
 * Operation selection schema
 */
const operationSelectionSchema = Joi.object({
  mode: Joi.string()
    .valid('single', 'tag', 'full')
    .required()
    .messages({
      'any.required': 'selection.mode is required',
      'any.only': 'selection.mode must be one of: single, tag, full',
    }),
  operationIds: Joi.when('mode', {
    is: 'single',
    then: Joi.array()
      .items(Joi.string().trim().min(1))
      .min(1)
      .required()
      .messages({
        'array.min': 'selection.operationIds must contain at least one operation ID',
        'any.required': 'selection.operationIds is required when mode is "single"',
      }),
    otherwise: Joi.forbidden(),
  }),
  tags: Joi.when('mode', {
    is: 'tag',
    then: Joi.array()
      .items(Joi.string().trim().min(1))
      .min(1)
      .required()
      .messages({
        'array.min': 'selection.tags must contain at least one tag',
        'any.required': 'selection.tags is required when mode is "tag"',
      }),
    otherwise: Joi.forbidden(),
  }),
});

/**
 * Plan run request schema
 */
const planRunRequestSchema = Joi.object({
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
  envName: Joi.string()
    .trim()
    .min(1)
    .max(128)
    .required()
    .messages({
      'string.empty': 'envName cannot be empty',
      'string.max': 'envName cannot exceed 128 characters',
      'any.required': 'envName is required',
    }),
  selection: operationSelectionSchema.required(),
});

/**
 * Execute run by ID schema
 * Allows optional overrides for execution customization
 */
const executeRunByIdSchema = Joi.object({
  runId: Joi.string()
    .trim()
    .min(1)
    .max(256)
    .required()
    .messages({
      'string.empty': 'runId cannot be empty',
      'any.required': 'runId is required',
    }),
  // Optional overrides for single operation execution
  overrides: Joi.object().unknown(true).optional(),
  // Optional per-operation overrides keyed by operationId
  operationOverrides: Joi.object().pattern(
    Joi.string().trim().min(1),
    Joi.object().unknown(true)
  ).optional(),
  // Run options from the UI wizard
  options: Joi.object({
    includeNegativeTests: Joi.boolean().optional(),
    includeAuthTests: Joi.boolean().optional(),
    timeoutMs: Joi.number().integer().min(1).max(600000).optional(),
    retries: Joi.number().integer().min(0).max(5).optional(),
  }).unknown(true).optional(),
  // Skip waiting for user input, use LLM suggestions directly
  skipUserPrompt: Joi.boolean().optional(),
});

/**
 * Execute run (plan and run) schema
 */
const executeRunPlanAndRunSchema = Joi.object({
  specId: Joi.string()
    .trim()
    .min(1)
    .max(256)
    .required(),
  envName: Joi.string()
    .trim()
    .min(1)
    .max(128)
    .required(),
  selection: operationSelectionSchema.required(),
  operationOverrides: Joi.object().pattern(
    Joi.string().trim().min(1),
    Joi.object().unknown(true)
  ).optional(),
  // Run options from the UI wizard
  options: Joi.object({
    includeNegativeTests: Joi.boolean().optional(),
    includeAuthTests: Joi.boolean().optional(),
    timeoutMs: Joi.number().integer().min(1).max(600000).optional(),
    retries: Joi.number().integer().min(0).max(5).optional(),
  }).unknown(true).optional(),
  // Skip waiting for user input, use LLM suggestions directly
  skipUserPrompt: Joi.boolean().optional(),
});

/**
 * Retry failed request schema
 */
const retryFailedRequestSchema = Joi.object({
  runId: Joi.string()
    .trim()
    .min(1)
    .max(256)
    .required()
    .messages({
      'string.empty': 'runId cannot be empty',
      'any.required': 'runId is required',
    }),
});

/**
 * Validate plan run request
 */
export function validatePlanRunRequest(data: any): void {
  const { error } = planRunRequestSchema.validate(data, { abortEarly: false });
  if (error) {
    const messages = error.details.map((detail) => detail.message);
    throw new ValidationError(`Validation failed: ${messages.join('; ')}`);
  }
}

/**
 * Validate execute run request (supports both formats)
 */
export function validateExecuteRunRequest(data: any): void {
  // Try execute by ID first
  const byIdResult = executeRunByIdSchema.validate(data, { abortEarly: false });
  if (!byIdResult.error) {
    return; // Valid execute by ID
  }

  // Try plan and run
  const planAndRunResult = executeRunPlanAndRunSchema.validate(data, { abortEarly: false });
  if (!planAndRunResult.error) {
    return; // Valid plan and run
  }

  // Both failed, throw error
  throw new ValidationError(
    'Request must provide either runId or (specId + envName + selection)'
  );
}

/**
 * Validate retry failed request
 */
export function validateRetryFailedRequest(data: any): { valid: boolean; errors?: string[] } {
  const { error } = retryFailedRequestSchema.validate(data, { abortEarly: false });
  if (error) {
    const messages = error.details.map((detail) => detail.message);
    return { valid: false, errors: messages };
  }
  return { valid: true };
}

/**
 * Validate runId parameter
 */
export function validateRunId(runId: any): { valid: boolean; errors?: string[] } {
  const schema = Joi.string().trim().min(1).max(256).required();
  const { error } = schema.validate(runId);
  if (error) {
    return { valid: false, errors: [error.message] };
  }
  return { valid: true };
}
