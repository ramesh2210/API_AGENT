import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import EnvironmentRepository from '../../domain/repositories/EnvironmentRepository';
import SpecRepository from '../../domain/repositories/SpecRepository';
import { CreateEnvironmentDto } from '../../api/dto/environment.dto';
import { NotFoundError } from '../../core/errors/NotFoundError';
import { generateId } from '../../utils/idGenerator';
import logger from '../../infrastructure/logging/Logger';

export interface CreateEnvironmentInput {
  specId: string;
  name: string;
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
  authConfig?: EnvironmentConfig['authConfig'];
  description?: string;
}

/**
 * Use case: Create a new environment configuration for a spec
 */
export async function createEnvironment(
  input: CreateEnvironmentInput,
  envRepo: EnvironmentRepository,
  specRepo: SpecRepository
): Promise<EnvironmentConfig> {
  logger.info('Creating environment', { specId: input.specId, name: input.name });

  // Verify spec exists
  const spec = await specRepo.getById(input.specId);
  if (!spec) {
    throw new NotFoundError(`Spec with id ${input.specId} not found`);
  }

  // Check if environment with same name already exists for this spec
  const existingEnvs = await envRepo.listBySpec(input.specId);
  const duplicate = existingEnvs.find(e => e.name === input.name);
  if (duplicate) {
    throw new Error(`Environment with name '${input.name}' already exists for this spec`);
  }

  // Create environment config
  const envConfig: EnvironmentConfig = {
    id: generateId('env'),
    specId: input.specId,
    name: input.name,
    baseUrl: input.baseUrl,
    defaultHeaders: input.defaultHeaders || {},
    authConfig: input.authConfig || null,
    description: input.description,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deleted: false
  };

  const created = await envRepo.create(envConfig);
  logger.info('Environment created', { envId: created.id, specId: input.specId, name: input.name });

  return created;
}
