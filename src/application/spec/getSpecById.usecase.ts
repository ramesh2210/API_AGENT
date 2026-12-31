import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import SpecRepository from '../../domain/repositories/SpecRepository';
import logger from '../../infrastructure/logging/Logger';

export interface SpecMetadata {
  id: string;
  title: string;
  version: string | undefined;
  description?: string;
  servers: string[];
  tags: string[];
  operationCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface TagSummary {
  name: string;
  operationCount: number;
  operations: string[]; // operationIds
}

/**
 * GetSpecByIdUseCase
 * 
 * Retrieves spec metadata and provides tag summaries.
 */
export class GetSpecByIdUseCase {
  constructor(private readonly specRepository: SpecRepository) {}

  /**
   * Get spec metadata (high-level info without full operations list)
   */
  async execute(specId: string): Promise<SpecMetadata> {
    logger.info('Getting spec metadata', { specId });

    const spec = await this.specRepository.getById(specId);
    if (!spec) {
      throw new Error(`Spec with id '${specId}' not found`);
    }

    const metadata: SpecMetadata = {
      id: spec.id,
      title: spec.title,
      version: spec.version,
      description: spec.description,
      servers: spec.servers || [],
      tags: spec.tags || [],
      operationCount: spec.operations.length,
      createdAt: spec.createdAt,
      updatedAt: spec.updatedAt,
    };

    return metadata;
  }

  /**
   * Get full spec (including operations)
   */
  async getFullSpec(specId: string): Promise<NormalizedSpec> {
    logger.info('Getting full spec', { specId });

    const spec = await this.specRepository.getById(specId);
    if (!spec) {
      throw new Error(`Spec with id '${specId}' not found`);
    }

    return spec;
  }

  /**
   * Get tag summaries with operation counts
   */
  async getTagSummaries(specId: string): Promise<TagSummary[]> {
    logger.info('Getting tag summaries', { specId });

    const spec = await this.specRepository.getById(specId);
    if (!spec) {
      throw new Error(`Spec with id '${specId}' not found`);
    }

    // Build a map of tag -> operations
    const tagMap = new Map<string, string[]>();

    spec.operations.forEach((op) => {
      const tags = op.tags && op.tags.length > 0 ? op.tags : ['untagged'];
      tags.forEach((tag) => {
        if (!tagMap.has(tag)) {
          tagMap.set(tag, []);
        }
        tagMap.get(tag)!.push(op.operationId);
      });
    });

    // Convert to array
    const summaries: TagSummary[] = Array.from(tagMap.entries()).map(([name, operations]) => ({
      name,
      operationCount: operations.length,
      operations,
    }));

    // Sort by operation count descending
    summaries.sort((a, b) => b.operationCount - a.operationCount);

    return summaries;
  }
}

export default GetSpecByIdUseCase;
