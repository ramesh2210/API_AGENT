import { Operation } from '../../domain/models/Operation';
import SpecRepository from '../../domain/repositories/SpecRepository';
import logger from '../../infrastructure/logging/Logger';

export interface OperationSummary {
  operationId: string;
  method: string;
  path: string;
  summary?: string;
  description?: string;
  tags: string[];
}

/**
 * ListOperationsUseCase
 * 
 * Retrieves operations for a given spec.
 * Returns a simplified list of operations (summary view).
 */
export class ListOperationsUseCase {
  constructor(private readonly specRepository: SpecRepository) {}

  async execute(specId: string): Promise<OperationSummary[]> {
    logger.info('Listing operations for spec', { specId });

    const spec = await this.specRepository.getById(specId);
    if (!spec) {
      throw new Error(`Spec with id '${specId}' not found`);
    }

    const operations: OperationSummary[] = spec.operations.map((op) => ({
      operationId: op.operationId,
      method: op.method,
      path: op.path,
      summary: op.summary,
      description: op.description,
      tags: op.tags || [],
    }));

    logger.info('Operations listed', { specId, count: operations.length });
    return operations;
  }

  /**
   * Get full operation details (not just summary)
   */
  async getOperationDetails(specId: string, operationId: string): Promise<Operation | null> {
    logger.info('Getting operation details', { specId, operationId });

    const spec = await this.specRepository.getById(specId);
    if (!spec) {
      throw new Error(`Spec with id '${specId}' not found`);
    }

    const operation = spec.operations.find((op) => op.operationId === operationId);
    if (!operation) {
      logger.warn('Operation not found', { specId, operationId });
      return null;
    }

    return operation;
  }
}

export default ListOperationsUseCase;
