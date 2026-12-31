/**
 * Request validators for LLM APIs.
 * Phase 9 - LLM-Assisted Payload Builder
 */

import { ValidationError } from '../../core/errors/ValidationError';
import { BuildPayloadRequestDto, PayloadBuildMode } from '../dto/llm.dto';

const VALID_MODES: PayloadBuildMode[] = ['schema-only', 'schema-with-llm'];

export function validateBuildPayloadRequest(body: any): BuildPayloadRequestDto {
  const errors: string[] = [];

  // Validate specId
  if (!body.specId || typeof body.specId !== 'string') {
    errors.push('specId is required and must be a string');
  }

  // Validate operationId
  if (!body.operationId || typeof body.operationId !== 'string') {
    errors.push('operationId is required and must be a string');
  }

  // Validate mode
  if (!body.mode || typeof body.mode !== 'string') {
    errors.push('mode is required and must be a string');
  } else if (!VALID_MODES.includes(body.mode as PayloadBuildMode)) {
    errors.push(`mode must be one of: ${VALID_MODES.join(', ')}`);
  }

  // Validate hints (optional)
  if (body.hints !== undefined && typeof body.hints !== 'object') {
    errors.push('hints must be an object if provided');
  }

  if (errors.length > 0) {
    throw new ValidationError(`Invalid build payload request: ${errors.join('; ')}`);
  }

  return {
    specId: body.specId,
    operationId: body.operationId,
    mode: body.mode as PayloadBuildMode,
    hints: body.hints,
  };
}
