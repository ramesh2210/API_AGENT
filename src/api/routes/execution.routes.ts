import { Router } from 'express';
import {
  planRunHandler,
  getRunStatusHandler,
  executeRunHandler,
  retryFailedTestHandler,
  listRunsHandler,
} from '../controllers/execution.controller';
import {
  getPendingParamsHandler,
  provideParamsHandler,
  cancelParamsRequestHandler,
} from '../controllers/executionParams.controller';

const router = Router();

/**
 * GET /execution/runs
 * List all runs with optional filtering and pagination
 */
router.get('/runs', listRunsHandler);

/**
 * POST /execution/plan
 * Create a test run plan
 */
router.post('/plan', planRunHandler);

/**
 * POST /execution/run
 * Execute a test run (by runId or plan + run in one call)
 */
router.post('/run', executeRunHandler);

/**
 * POST /execution/retry-failed
 * Retry only failed/errored tests from a previous run
 */
router.post('/retry-failed', retryFailedTestHandler);

/**
 * GET /execution/status/:runId
 * Get run status and details
 */
router.get('/status/:runId', getRunStatusHandler);

/**
 * GET /execution/params/pending/:runId
 * Get pending parameter requests for a run
 */
router.get('/params/pending/:runId', getPendingParamsHandler);

/**
 * POST /execution/params/provide
 * Provide parameters for a pending request
 */
router.post('/params/provide', provideParamsHandler);

/**
 * POST /execution/params/cancel
 * Cancel a pending parameter request
 */
router.post('/params/cancel', cancelParamsRequestHandler);

export default router;
