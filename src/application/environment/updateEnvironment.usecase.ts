import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import EnvironmentRepository from '../../domain/repositories/EnvironmentRepository';
import { UpdateEnvironmentDto } from '../../api/dto/environment.dto';
import { NotFoundError } from '../../core/errors/NotFoundError';
import logger from '../../infrastructure/logging/Logger';

export interface UpdateEnvironmentInput {
  name?: string;
  baseUrl?: string;
  defaultHeaders?: Record<string, string>;
  authConfig?: EnvironmentConfig['authConfig'];
  description?: string;
}

/**
 * Use case: Update an existing environment configuration
 */
export async function updateEnvironment(
  envId: string,
  input: UpdateEnvironmentInput,
  envRepo: EnvironmentRepository
): Promise<EnvironmentConfig> {
  logger.info('Updating environment', { envId });

  // Get existing environment
  const existing = await envRepo.getById(envId);
  if (!existing) {
    throw new NotFoundError(`Environment with id ${envId} not found`);
  }

  // Check for duplicate name if name is being changed
  if (input.name && input.name !== existing.name) {
    const existingEnvs = await envRepo.listBySpec(existing.specId);
    const duplicate = existingEnvs.find(e => e.name === input.name && e.id !== envId);
    if (duplicate) {
      throw new Error(`Environment with name '${input.name}' already exists for this spec`);
    }
  }

  // Build updated environment
  const updated: EnvironmentConfig = {
    ...existing,
    ...(input.name !== undefined && { name: input.name }),
    ...(input.baseUrl !== undefined && { baseUrl: input.baseUrl }),
    ...(input.defaultHeaders !== undefined && { defaultHeaders: input.defaultHeaders }),
    ...(input.authConfig !== undefined && { authConfig: input.authConfig }),
    ...(input.description !== undefined && { description: input.description }),
    updatedAt: new Date().toISOString()
  };

  const result = await envRepo.update(updated);
  logger.info('Environment updated', { envId });

  return result;
}
