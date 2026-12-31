/**
 * Execution Parameters Controller
 * 
 * Handles parameter requests during execution pause
 */

import { Request, Response } from 'express';
import { pendingParametersStore } from '../../infrastructure/persistence/PendingParametersStore';
import { ParamsProvidedPayload } from '../../domain/models/ExecutionEvents';
import logger from '../../infrastructure/logging/Logger';

/**
 * GET /api/execution/params/pending/:runId
 * 
 * Get pending parameter requests for a run
 */
export async function getPendingParamsHandler(req: Request, res: Response): Promise<void> {
  try {
    const { runId } = req.params;

    const pendingRequest = pendingParametersStore.getPendingRequestForRun(runId);

    if (!pendingRequest) {
      res.json({ pending: false });
      return;
    }

    logger.info('Pending parameter request retrieved', { runId });

    res.json({
      pending: true,
      request: pendingRequest
    });
  } catch (error) {
    throw error;
  }
}

/**
 * POST /api/execution/params/provide
 * 
 * Provide parameters for a pending request
 * 
 * Body:
 * {
 *   "runId": "run_123",
 *   "testCaseId": "test_456",
 *   "pathParams": {
 *     "tableName": "incident",
 *     "sys_id": "INC0001"
 *   }
 * }
 */
export async function provideParamsHandler(req: Request, res: Response): Promise<void> {
  try {
    const payload: ParamsProvidedPayload = req.body;

    if (!payload.runId || !payload.testCaseId || !payload.pathParams) {
      res.status(400).json({ error: 'Missing required fields: runId, testCaseId, pathParams' });
      return;
    }

    const success = pendingParametersStore.provideParameters(payload);

    if (!success) {
      res.status(404).json({ error: 'No pending parameter request found for this run/test' });
      return;
    }

    logger.info('Parameters provided by user', {
      runId: payload.runId,
      testCaseId: payload.testCaseId,
      params: Object.keys(payload.pathParams)
    });

    res.json({ success: true, message: 'Parameters provided, execution will resume' });
  } catch (error) {
    throw error;
  }
}

/**
 * POST /api/execution/params/cancel
 * 
 * Cancel a pending parameter request
 */
export async function cancelParamsRequestHandler(req: Request, res: Response): Promise<void> {
  try {
    const { runId, testCaseId } = req.body;

    if (!runId || !testCaseId) {
      res.status(400).json({ error: 'Missing required fields: runId, testCaseId' });
      return;
    }

    const success = pendingParametersStore.cancelRequest(runId, testCaseId);

    if (!success) {
      res.status(404).json({ error: 'No pending parameter request found' });
      return;
    }

    logger.info('Parameter request cancelled', { runId, testCaseId });

    res.json({ success: true, message: 'Parameter request cancelled' });
  } catch (error) {
    throw error;
  }
}
