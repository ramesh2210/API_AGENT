import { GenerateTestsRequestDto } from '../dto/testgen.dto';

/**
 * Validate generate tests request
 */
export function validateGenerateTestsRequest(data: any): void {
  if (!data.specId || typeof data.specId !== 'string') {
    throw new Error('specId is required and must be a string');
  }

  if (!data.selection || typeof data.selection !== 'object') {
    throw new Error('selection is required');
  }

  const { mode, operationIds, tags } = data.selection;

  if (!mode || !['single', 'tag', 'full'].includes(mode)) {
    throw new Error('selection.mode must be one of: single, tag, full');
  }

  if (mode === 'single' && (!operationIds || !Array.isArray(operationIds) || operationIds.length === 0)) {
    throw new Error('selection.operationIds is required and must be a non-empty array for mode=single');
  }

  if (mode === 'tag' && (!tags || !Array.isArray(tags) || tags.length === 0)) {
    throw new Error('selection.tags is required and must be a non-empty array for mode=tag');
  }

  // Validate options if provided
  if (data.options && typeof data.options === 'object') {
    const { framework, groupBy } = data.options;

    if (framework && !['jest', 'mocha'].includes(framework)) {
      throw new Error('options.framework must be one of: jest, mocha');
    }

    if (groupBy && !['path', 'tag', 'operation'].includes(groupBy)) {
      throw new Error('options.groupBy must be one of: path, tag, operation');
    }
  }
}

export default validateGenerateTestsRequest;
