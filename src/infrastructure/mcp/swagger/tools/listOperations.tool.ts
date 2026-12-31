/**
 * MCP Tool: List Operations
 * Phase 10 - MCP Tool Integration
 * 
 * This tool allows AI agents to discover available API operations from a spec.
 * It delegates to the listOperations use case and does not contain business logic.
 * 
 * Tool Name: swagger_list_operations
 * Input: { specId: string }
 * Output: List of operations with operationId, method, path, tags, summary
 */

import { ListOperationsUseCase, OperationSummary } from '../../../../application/spec/listOperations.usecase';
import { SpecRepository } from '../../../../domain/repositories/SpecRepository';
import logger from '../../../logging/Logger';

/**
 * Input schema for the listOperations MCP tool
 */
export interface ListOperationsToolInput {
  specId: string;
}

/**
 * Output schema for the listOperations MCP tool
 */
export interface ListOperationsToolOutput {
  specId: string;
  operations: Array<{
    operationId: string;
    method: string;
    path: string;
    summary?: string;
    description?: string;
    tags: string[];
  }>;
  count: number;
}

/**
 * Tool metadata for MCP registration
 */
export const listOperationsToolMetadata = {
  name: 'swagger_list_operations',
  description: 'List all available API operations from a Swagger/OpenAPI specification. Returns operations with their method, path, tags, and summary.',
  inputSchema: {
    type: 'object',
    properties: {
      specId: {
        type: 'string',
        description: 'The unique identifier of the imported Swagger/OpenAPI spec',
      },
    },
    required: ['specId'],
  },
};

/**
 * Create the listOperations tool handler
 * 
 * @param specRepository - Repository for fetching specs
 * @returns MCP tool handler function
 */
export function createListOperationsTool(
  specRepository: SpecRepository
): (input: ListOperationsToolInput) => Promise<ListOperationsToolOutput> {
  return async (input: ListOperationsToolInput): Promise<ListOperationsToolOutput> => {
    logger.info('MCP Tool: swagger_list_operations called', { specId: input.specId });

    // Validate input
    if (!input.specId || typeof input.specId !== 'string') {
      throw new Error('Invalid input: specId is required and must be a string');
    }

    // Delegate to use case
    const useCase = new ListOperationsUseCase(specRepository);
    const operations: OperationSummary[] = await useCase.execute(input.specId);

    // Map to output format
    const output: ListOperationsToolOutput = {
      specId: input.specId,
      operations: operations.map(op => ({
        operationId: op.operationId,
        method: op.method,
        path: op.path,
        summary: op.summary,
        description: op.description,
        tags: op.tags,
      })),
      count: operations.length,
    };

    logger.info('MCP Tool: swagger_list_operations success', {
      specId: input.specId,
      count: operations.length
    });

    return output;
  };
}

export default {
  metadata: listOperationsToolMetadata,
  createHandler: createListOperationsTool,
};
