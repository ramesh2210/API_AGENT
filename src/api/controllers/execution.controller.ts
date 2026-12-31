import { Request, Response, NextFunction } from 'express';
import { validatePlanRunRequest, validateExecuteRunRequest, validateRunId, validateRetryFailedRequest } from '../validators/execution.validator';
import {
  PlanRunRequestDto,
  PlanRunResponseDto,
  RunStatusResponseDto,
  ExecuteRunRequestDto,
  ExecuteRunResponseDto,
  RetryFailedRequestDto,
  RetryFailedResponseDto,
} from '../dto/execution.dto';
import { planRun } from '../../application/execution/planRun.usecase';
import { getRunStatus } from '../../application/execution/getRunStatus.usecase';
import { executeRun } from '../../application/execution/executeRun.usecase';
import { retryFailedTest } from '../../application/execution/retryFailedTest.usecase';
import { specRepository, environmentRepository, runPlanRepository, runReportRepository } from '../../infrastructure/persistence';
import { InMemoryTestTemplateRepository } from '../../infrastructure/persistence/InMemoryTestTemplateRepository';
import logger from '../../infrastructure/logging/Logger';

// Repository instances
const testTemplateRepo = new InMemoryTestTemplateRepository();

/**
 * POST /execution/plan
 * Create a test run plan
 */
export async function planRunHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    validatePlanRunRequest(req.body);
    const dto: PlanRunRequestDto = req.body;

    const runPlan = await planRun(
      {
        specId: dto.specId,
        envName: dto.envName,
        selection: dto.selection,
      },
      specRepository,
      environmentRepository,
      runPlanRepository,
      testTemplateRepo
    );

    const response: PlanRunResponseDto = {
      runId: runPlan.runId,
      specId: runPlan.specId,
      envName: runPlan.envName,
      operationCount: new Set(runPlan.tests.map(t => t.operationId)).size,
      testCount: runPlan.tests.length,
      createdAt: runPlan.createdAt,
      status: runPlan.status || 'planned',
    };

    logger.info('Run plan created successfully', { runId: runPlan.runId });
    res.status(201).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /execution/status/:runId
 * Get run status and details
 */
export async function getRunStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { runId } = req.params;

    const validation = validateRunId(runId);
    if (!validation.valid) {
      res.status(400).json({ error: 'Invalid runId', details: validation.errors });
      return;
    }

    const runPlan = await getRunStatus(runId, runPlanRepository);

    // Try to get the run report if execution has completed
    const runReport = await runReportRepository.getByRunId(runId);

    if (runReport) {
      // Return full report format
      const response: ExecuteRunResponseDto = {
        runId: runReport.runId,
        specId: runReport.specId,
        envName: runReport.envName,
        status: runReport.errors > 0 ? 'failed' : 'completed',
        total: runReport.total,
        passed: runReport.passed,
        failed: runReport.failed,
        errors: runReport.errors,
        results: runReport.results,
        startedAt: runReport.startedAt,
        finishedAt: runReport.finishedAt,
        aggregates: runReport.aggregates,
      };
      logger.info('Run report retrieved successfully', { runId });
      res.status(200).json(response);
      return;
    }

    // Return plan status if no report yet
    const response: RunStatusResponseDto = {
      runId: runPlan.runId,
      specId: runPlan.specId,
      envName: runPlan.envName,
      status: runPlan.status || 'planned',
      operationCount: new Set(runPlan.tests.map(t => t.operationId)).size,
      testCount: runPlan.tests.length,
      createdAt: runPlan.createdAt,
      tests: runPlan.tests,
    };

    logger.info('Run status retrieved successfully', { runId });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /execution/run
 * Execute a test run (Option 1: existing runId OR Option 2: plan + run)
 */
export async function executeRunHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const dto: ExecuteRunRequestDto = req.body;

    // Validate incoming execute request (supports both runId or plan+run)
    try {
      validateExecuteRunRequest(req.body);
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
      return;
    }

    const report = await executeRun(
      dto as any,
      specRepository,
      environmentRepository,
      runPlanRepository,
      runReportRepository
    );

    const response: ExecuteRunResponseDto = {
      runId: report.runId,
      specId: report.specId,
      envName: report.envName,
      status: report.errors > 0 ? 'failed' : 'completed',
      total: report.total,
      passed: report.passed,
      failed: report.failed,
      errors: report.errors,
      results: report.results,
      startedAt: report.startedAt,
      finishedAt: report.finishedAt,
      aggregates: report.aggregates,
    };

    logger.info('Run execution completed successfully', { runId: report.runId });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * POST /execution/retry-failed
 * Retry only the failed/errored tests from a previous run
 */
export async function retryFailedTestHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const validation = validateRetryFailedRequest(req.body);
    if (!validation.valid) {
      res.status(400).json({ error: 'Invalid request', details: validation.errors });
      return;
    }

    const dto: RetryFailedRequestDto = req.body;

    const report = await retryFailedTest(
      { runId: dto.runId },
      specRepository,
      environmentRepository,
      runPlanRepository,
      runReportRepository
    );

    const response: RetryFailedResponseDto = {
      runId: report.runId,
      specId: report.specId,
      envName: report.envName,
      status: report.errors > 0 ? 'failed' : 'completed',
      total: report.total,
      passed: report.passed,
      failed: report.failed,
      errors: report.errors,
      results: report.results,
      startedAt: report.startedAt,
      finishedAt: report.finishedAt,
      aggregates: report.aggregates,
    };

    logger.info('Retry failed tests completed successfully', { originalRunId: dto.runId, newRunId: report.runId });
    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /execution/runs
 * List all runs with optional filtering
 */
export async function listRunsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { specId, envName, limit = '50', offset = '0' } = req.query;

    let runs = await runReportRepository.list();

    // Apply filters
    if (specId && typeof specId === 'string') {
      runs = runs.filter(r => r.specId === specId);
    }
    if (envName && typeof envName === 'string') {
      runs = runs.filter(r => r.envName === envName);
    }

    // Sort by finishedAt (newest first)
    runs.sort((a, b) => {
      const aDate = a.finishedAt || a.startedAt || '';
      const bDate = b.finishedAt || b.startedAt || '';
      return bDate.localeCompare(aDate);
    });

    // Apply pagination
    const limitNum = Math.min(parseInt(limit as string, 10) || 50, 100);
    const offsetNum = parseInt(offset as string, 10) || 0;
    const paginatedRuns = runs.slice(offsetNum, offsetNum + limitNum);

    // Map to summary response
    const response = paginatedRuns.map(r => ({
      runId: r.runId,
      specId: r.specId,
      envName: r.envName,
      total: r.total,
      passed: r.passed,
      failed: r.failed,
      errors: r.errors,
      startedAt: r.startedAt,
      finishedAt: r.finishedAt,
    }));

    logger.info('Runs listed successfully', { count: response.length, total: runs.length });
    res.status(200).json({
      runs: response,
      total: runs.length,
      limit: limitNum,
      offset: offsetNum,
    });
  } catch (error) {
    next(error);
  }
}
