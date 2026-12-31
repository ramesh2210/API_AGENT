import EnvironmentRepository from '../../domain/repositories/EnvironmentRepository';
import { NotFoundError } from '../../core/errors/NotFoundError';
import logger from '../../infrastructure/logging/Logger';

/**
 * Use case: Delete (logical) an environment configuration
 */
export async function deleteEnvironment(
  envId: string,
  envRepo: EnvironmentRepository
): Promise<void> {
  logger.info('Deleting environment', { envId });

  // Verify environment exists
  const existing = await envRepo.getById(envId);
  if (!existing) {
    throw new NotFoundError(`Environment with id ${envId} not found`);
  }

  await envRepo.delete(envId);
  logger.info('Environment deleted', { envId });
}
