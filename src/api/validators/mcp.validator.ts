/**
 * Request validators for MCP API endpoints.
 * Phase 10 - MCP Tool Integration
 */

import { ValidationError } from '../../core/errors/ValidationError';
import {
  ListOperationsRequestDto,
  PlanRunRequestDto,
  ExecuteOperationRequestDto,
  GenerateAxiosTestsRequestDto,
  SelectionModeDto,
} from '../dto/mcp.dto';

const VALID_SELECTION_MODES: SelectionModeDto[] = ['single', 'tag', 'full'];
const VALID_FRAMEWORKS = ['jest', 'mocha'];
const VALID_GROUP_BY = ['path', 'tag', 'operation'];

export function validateListOperationsRequest(body: any): ListOperationsRequestDto {
  const errors: string[] = [];

  if (!body.specId || typeof body.specId !== 'string') {
    errors.push('specId is required and must be a string');
  }

  if (errors.length > 0) {
    throw new ValidationError(`Invalid list operations request: ${errors.join('; ')}`);
  }

  return { specId: body.specId };
}

export function validatePlanRunRequest(body: any): PlanRunRequestDto {
  const errors: string[] = [];

  if (!body.specId || typeof body.specId !== 'string') {
    errors.push('specId is required and must be a string');
  }

  if (!body.envName || typeof body.envName !== 'string') {
    errors.push('envName is required and must be a string');
  }

  if (!body.selection || typeof body.selection !== 'object') {
    errors.push('selection is required and must be an object');
  } else {
    const { mode, operationIds, tags } = body.selection;

    if (!mode || !VALID_SELECTION_MODES.includes(mode)) {
      errors.push(`selection.mode must be one of: ${VALID_SELECTION_MODES.join(', ')}`);
    }

    if (mode === 'single') {
      if (!operationIds || !Array.isArray(operationIds) || operationIds.length === 0) {
        errors.push('selection.operationIds is required for mode=single and must be a non-empty array');
      }
    }

    if (mode === 'tag') {
      if (!tags || !Array.isArray(tags) || tags.length === 0) {
        errors.push('selection.tags is required for mode=tag and must be a non-empty array');
      }
    }
  }

  if (errors.length > 0) {
    throw new ValidationError(`Invalid plan run request: ${errors.join('; ')}`);
  }

  return {
    specId: body.specId,
    envName: body.envName,
    selection: body.selection,
  };
}

export function validateExecuteOperationRequest(body: any): ExecuteOperationRequestDto {
  const errors: string[] = [];

  if (!body.specId || typeof body.specId !== 'string') {
    errors.push('specId is required and must be a string');
  }

  if (!body.envName || typeof body.envName !== 'string') {
    errors.push('envName is required and must be a string');
  }

  if (!body.operationId || typeof body.operationId !== 'string') {
    errors.push('operationId is required and must be a string');
  }

  if (body.overrides !== undefined && typeof body.overrides !== 'object') {
    errors.push('overrides must be an object if provided');
  }

  if (errors.length > 0) {
    throw new ValidationError(`Invalid execute operation request: ${errors.join('; ')}`);
  }

  return {
    specId: body.specId,
    envName: body.envName,
    operationId: body.operationId,
    overrides: body.overrides,
  };
}

export function validateGenerateAxiosTestsRequest(body: any): GenerateAxiosTestsRequestDto {
  const errors: string[] = [];

  if (!body.specId || typeof body.specId !== 'string') {
    errors.push('specId is required and must be a string');
  }

  if (!body.selection || typeof body.selection !== 'object') {
    errors.push('selection is required and must be an object');
  } else {
    const { mode, operationIds, tags } = body.selection;

    if (!mode || !VALID_SELECTION_MODES.includes(mode)) {
      errors.push(`selection.mode must be one of: ${VALID_SELECTION_MODES.join(', ')}`);
    }

    if (mode === 'single') {
      if (!operationIds || !Array.isArray(operationIds) || operationIds.length === 0) {
        errors.push('selection.operationIds is required for mode=single and must be a non-empty array');
      }
    }

    if (mode === 'tag') {
      if (!tags || !Array.isArray(tags) || tags.length === 0) {
        errors.push('selection.tags is required for mode=tag and must be a non-empty array');
      }
    }
  }

  if (body.options !== undefined && typeof body.options !== 'object') {
    errors.push('options must be an object if provided');
  } else if (body.options) {
    const { framework, groupBy } = body.options;

    if (framework && !VALID_FRAMEWORKS.includes(framework)) {
      errors.push(`options.framework must be one of: ${VALID_FRAMEWORKS.join(', ')}`);
    }

    if (groupBy && !VALID_GROUP_BY.includes(groupBy)) {
      errors.push(`options.groupBy must be one of: ${VALID_GROUP_BY.join(', ')}`);
    }
  }

  if (errors.length > 0) {
    throw new ValidationError(`Invalid generate axios tests request: ${errors.join('; ')}`);
  }

  return {
    specId: body.specId,
    selection: body.selection,
    options: body.options,
  };
}
