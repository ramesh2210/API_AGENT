import { RunPlan } from '../../domain/models/RunPlan';
import RunPlanRepository from '../../domain/repositories/RunPlanRepository';
import { NotFoundError } from '../../core/errors/NotFoundError';
import logger from '../../infrastructure/logging/Logger';

/**
 * Use case: Get run status
 * - Fetch run plan by ID
 * - Return status and metadata
 */
export async function getRunStatus(
  runId: string,
  runPlanRepo: RunPlanRepository
): Promise<RunPlan> {
  logger.info('Fetching run status', { runId });

  const runPlan = await runPlanRepo.getById(runId);
  if (!runPlan) {
    throw new NotFoundError(`Run plan with id ${runId} not found`);
  }

  logger.info('Run status retrieved', { runId, status: runPlan.status });

  return runPlan;
}
