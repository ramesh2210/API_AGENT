import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import EnvironmentRepository from '../../domain/repositories/EnvironmentRepository';
import logger from '../../infrastructure/logging/Logger';

/**
 * Use case: List all environments for a specific spec
 */
export async function listEnvironments(
  specId: string,
  envRepo: EnvironmentRepository
): Promise<EnvironmentConfig[]> {
  logger.info('Listing environments for spec', { specId });

  const environments = await envRepo.listBySpec(specId);

  logger.info('Environments listed', { specId, count: environments.length });

  return environments;
}
