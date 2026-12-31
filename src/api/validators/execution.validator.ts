import { PlanRunRequestDto, OperationSelection } from '../dto/execution.dto';
import { ValidationError } from '../../core/errors/ValidationError';
import { validateExecuteRunRequest as validateExecuteRunRequestJoi } from './execution.validator.joi';

/**
 * Validate PlanRunRequestDto payload
 */
export function validatePlanRunRequest(data: any): asserts data is PlanRunRequestDto {
  const errors: string[] = [];

  if (!data || typeof data !== 'object') {
    throw new ValidationError('Request body must be an object');
  }

  // specId required
  if (!data.specId || typeof data.specId !== 'string' || data.specId.trim() === '') {
    errors.push('specId is required and must be a non-empty string');
  }

  // envName required
  if (!data.envName || typeof data.envName !== 'string' || data.envName.trim() === '') {
    errors.push('envName is required and must be a non-empty string');
  }

  // selection required and must be object
  if (!data.selection || typeof data.selection !== 'object' || Array.isArray(data.selection)) {
    errors.push('selection is required and must be an object');
  } else {
    validateOperationSelection(data.selection, errors);
  }

  if (errors.length > 0) {
    throw new ValidationError(`Validation failed: ${errors.join(', ')}`);
  }
}

/**
 * Validate OperationSelection object
 */
function validateOperationSelection(selection: any, errors: string[]): asserts selection is OperationSelection {
  // mode required
  const validModes = ['single', 'tag', 'full'];
  if (!selection.mode || !validModes.includes(selection.mode)) {
    errors.push(`selection.mode is required and must be one of: ${validModes.join(', ')}`);
    return;
  }

  // mode-specific validation
  if (selection.mode === 'single') {
    if (!selection.operationIds || !Array.isArray(selection.operationIds) || selection.operationIds.length === 0) {
      errors.push('selection.operationIds is required for mode=single and must be a non-empty array');
    }
  }

  if (selection.mode === 'tag') {
    if (!selection.tags || !Array.isArray(selection.tags) || selection.tags.length === 0) {
      errors.push('selection.tags is required for mode=tag and must be a non-empty array');
    }
  }

  // mode=full requires no extra fields
}

/**
 * Validate runId parameter
 */
export function validateRunId(runId: any): { valid: boolean; errors?: string[] } {
  if (!runId || typeof runId !== 'string' || runId.trim() === '') {
    return { valid: false, errors: ['runId is required and must be a non-empty string'] };
  }
  return { valid: true };
}

/**
 * Validate RetryFailedRequestDto payload
 */
export function validateRetryFailedRequest(data: any): { valid: boolean; errors?: string[] } {
  if (!data || typeof data !== 'object') {
    return { valid: false, errors: ['Request body must be an object'] };
  }

  if (!data.runId || typeof data.runId !== 'string' || data.runId.trim() === '') {
    return { valid: false, errors: ['runId is required and must be a non-empty string'] };
  }

  return { valid: true };
}

/**
 * Re-export/adapter for Joi-based execute-run validator.
 * Some modules import `validateExecuteRunRequest` from this file
 * (execution.validator.ts) so provide a thin wrapper forwarding
 * to the Joi implementation to avoid import/runtime errors.
 */
export function validateExecuteRunRequest(data: any): void {
  return validateExecuteRunRequestJoi(data);
}
