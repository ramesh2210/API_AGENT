import { RunPlanRepository } from '../../domain/repositories/RunPlanRepository';
import { RunReportRepository } from '../../domain/repositories/RunReportRepository';
import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { EnvironmentRepository } from '../../domain/repositories/EnvironmentRepository';
import { RunReport } from '../../domain/models/RunReport';
import { NotFoundError } from '../../core/errors/NotFoundError';
import { executeRun } from './executeRun.usecase';
import logger from '../../infrastructure/logging/Logger';

export interface RetryFailedTestInput {
  runId: string;
}

/**
 * Phase 11: Retry Failed Test Use Case
 * 
 * Given a runId, fetch the report and plan, then:
 * - Build a new temporary RunPlan with only failed or errored tests
 * - Execute the failed tests
 * - Return a new RunReport
 * 
 * This allows users to retry only the tests that didn't pass in a previous run.
 */
export async function retryFailedTest(
  input: RetryFailedTestInput,
  specRepo: SpecRepository,
  envRepo: EnvironmentRepository,
  runPlanRepo: RunPlanRepository,
  runReportRepo: RunReportRepository
): Promise<RunReport> {
  logger.info('Retrying failed tests', { runId: input.runId });

  // 1. Fetch the original run plan
  const originalPlan = await runPlanRepo.getById(input.runId);
  if (!originalPlan) {
    throw new NotFoundError(`Run plan with id ${input.runId} not found`);
  }

  // 2. Fetch the original run report
  const originalReport = await runReportRepo.getByRunId(input.runId);
  if (!originalReport) {
    throw new NotFoundError(`Run report for runId ${input.runId} not found`);
  }

  // 3. Identify failed and errored test IDs
  const failedTestIds = originalReport.results
    .filter(r => !r.passed)
    .map(r => r.testId);

  if (failedTestIds.length === 0) {
    logger.info('No failed tests to retry', { runId: input.runId });
    // Return the original report since there's nothing to retry
    return originalReport;
  }

  logger.info('Found failed tests to retry', {
    runId: input.runId,
    failedCount: failedTestIds.length,
  });

  // 4. Build a new temporary RunPlan with only failed tests
  const failedTests = originalPlan.tests.filter(t => failedTestIds.includes(t.id));

  // Create a new temporary plan with failed tests
  const retryPlan = {
    ...originalPlan,
    runId: `${originalPlan.runId}_retry_${Date.now()}`,
    tests: failedTests,
    createdAt: new Date().toISOString(),
    status: 'planned' as const,
  };

  // Save the retry plan
  await runPlanRepo.save(retryPlan);

  logger.info('Retry plan created', {
    originalRunId: input.runId,
    retryRunId: retryPlan.runId,
    testCount: failedTests.length,
  });

  // 5. Execute the retry plan
  const retryReport = await executeRun(
    { runId: retryPlan.runId },
    specRepo,
    envRepo,
    runPlanRepo,
    runReportRepo
  );

  logger.info('Retry execution completed', {
    originalRunId: input.runId,
    retryRunId: retryPlan.runId,
    passed: retryReport.passed,
    failed: retryReport.failed,
    errors: retryReport.errors,
  });

  return retryReport;
}

export default retryFailedTest;
