/**
 * Swagger MCP Controller - HTTP bridge to MCP tools for agents.
 * Phase 10 - MCP Tool Integration (Hybrid Tool Surface)
 * 
 * These endpoints expose agent-friendly HTTP APIs that call the same
 * application use cases as traditional REST APIs.
 * 
 * MCP tools call ONLY application use cases, no direct infrastructure access.
 */

import { Request, Response } from 'express';
import { ListOperationsUseCase } from '../../../application/spec/listOperations.usecase';
import { planRun } from '../../../application/execution/planRun.usecase';
import { executeRun } from '../../../application/execution/executeRun.usecase';
import { generateAxiosTests } from '../../../application/testgen/generateAxiosTests.usecase';
import {
  specRepository,
  environmentRepository,
  runPlanRepository,
  runReportRepository,
} from '../../../infrastructure/persistence';
import { InMemoryTestTemplateRepository } from '../../../infrastructure/persistence/InMemoryTestTemplateRepository';
import {
  validateListOperationsRequest,
  validatePlanRunRequest,
  validateExecuteOperationRequest,
  validateGenerateAxiosTestsRequest,
} from '../../validators/mcp.validator';
import {
  ListOperationsResponseDto,
  PlanRunResponseDto,
  ExecuteOperationResponseDto,
  GenerateAxiosTestsResponseDto,
} from '../../dto/mcp.dto';
import logger from '../../../infrastructure/logging/Logger';

/**
 * POST /api/mcp/swagger/list-operations
 * 
 * Returns list of operations for a spec (agent can choose from).
 * 
 * Request: { "specId": "spec-123" }
 * Response: { "specId": "...", "operations": [...], "count": 0 }
 */
export async function listOperationsHandler(req: Request, res: Response): Promise<void> {
  try {
    const dto = validateListOperationsRequest(req.body);

    logger.info('MCP: List operations request', { specId: dto.specId });

    // Call use case
    const useCase = new ListOperationsUseCase(specRepository);
    const operations = await useCase.execute(dto.specId);

    // Map to response DTO
    const response: ListOperationsResponseDto = {
      specId: dto.specId,
      operations: operations.map(op => ({
        operationId: op.operationId,
        method: op.method,
        path: op.path,
        summary: op.summary,
        description: op.description,
        tags: op.tags,
      })),
      count: operations.length,
    };

    logger.info('MCP: List operations success', { specId: dto.specId, count: operations.length });

    res.json(response);
  } catch (error) {
    throw error;
  }
}

/**
 * POST /api/mcp/swagger/plan-run
 * 
 * Plan a test run (select operations and generate test case definitions).
 * 
 * Request: {
 *   "specId": "spec-123",
 *   "envName": "qa",
 *   "selection": { "mode": "tag", "tags": ["Accounts"] }
 * }
 * 
 * Response: {
 *   "runId": "...",
 *   "specId": "...",
 *   "envName": "qa",
 *   "operationCount": 5,
 *   "testCount": 15,
 *   "summary": { ... }
 * }
 */
export async function planRunHandler(req: Request, res: Response): Promise<void> {
  try {
    const dto = validatePlanRunRequest(req.body);

    logger.info('MCP: Plan run request', {
      specId: dto.specId,
      envName: dto.envName,
      selection: dto.selection,
    });

    // Call use case
    const testTemplateRepo = new InMemoryTestTemplateRepository();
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

    // Map to response DTO
    const response: PlanRunResponseDto = {
      runId: runPlan.runId,
      specId: runPlan.specId,
      envName: runPlan.envName,
      operationCount: runPlan.tests.length,
      testCount: runPlan.tests.length,
      summary: {
        selectedOperations: runPlan.tests.length,
        generatedTests: runPlan.tests.length,
        status: runPlan.status || 'planned',
      },
    };

    logger.info('MCP: Plan run success', {
      runId: runPlan.runId,
      operationCount: runPlan.tests.length,
      testCount: runPlan.tests.length,
    });

    res.json(response);
  } catch (error) {
    throw error;
  }
}

/**
 * POST /api/mcp/swagger/execute-operation
 * 
 * Execute a single operation with optional overrides.
 * 
 * Request: {
 *   "specId": "spec-123",
 *   "envName": "qa",
 *   "operationId": "GET_/customers",
 *   "overrides": {
 *     "pathParams": { "id": "123" },
 *     "query": { "active": true },
 *     "headers": { "x-correlation-id": "abc" },
 *     "body": { ... }
 *   }
 * }
 * 
 * Response: {
 *   "operationId": "...",
 *   "method": "...",
 *   "path": "...",
 *   "request": { ... },
 *   "response": { ... },
 *   "timing": { "durationMs": 123 },
 *   "result": "success" | "failed" | "error"
 * }
 */
export async function executeOperationHandler(req: Request, res: Response): Promise<void> {
  try {
    const dto = validateExecuteOperationRequest(req.body);

    logger.info('MCP: Execute operation request', {
      specId: dto.specId,
      envName: dto.envName,
      operationId: dto.operationId,
    });

    // Execute single operation using executeRun with single mode
    const runReport = await executeRun(
      {
        specId: dto.specId,
        envName: dto.envName,
        selection: {
          mode: 'single',
          operationIds: [dto.operationId],
        },
        overrides: dto.overrides, // Pass overrides from request
      },
      specRepository,
      environmentRepository,
      runPlanRepository,
      runReportRepository
    );

    // Extract single test result
    const testResult = runReport.results[0];
    if (!testResult) {
      throw new Error(`No test result for operation ${dto.operationId}`);
    }

    // Map to response DTO
    const response: ExecuteOperationResponseDto = {
      operationId: testResult.operationId,
      method: testResult.request?.method || 'UNKNOWN',
      path: testResult.request?.url || 'UNKNOWN',
      request: {
        url: testResult.request?.url || '',
        method: testResult.request?.method || '',
        headers: testResult.request?.headers,
        params: testResult.request?.params,
        body: testResult.request?.body,
      },
      response: {
        status: testResult.statusCode || 0,
        statusText: testResult.response?.statusText || '',
        headers: testResult.response?.headers,
        body: testResult.response?.body,
      },
      timing: {
        durationMs: testResult.durationMs || 0,
      },
      result: testResult.passed ? 'success' : testResult.error ? 'error' : 'failed',
    };

    logger.info('MCP: Execute operation success', {
      operationId: dto.operationId,
      status: testResult.statusCode,
      result: response.result,
    });

    res.json(response);
  } catch (error) {
    throw error;
  }
}

/**
 * POST /api/mcp/swagger/generate-axios-tests
 * 
 * Generate Axios + Jest test code from spec (agent variant).
 * Same as /testgen/generate-axios-tests but oriented for agent workflows.
 * 
 * Request: {
 *   "specId": "spec-123",
 *   "selection": { "mode": "tag", "tags": ["Payments"] },
 *   "options": {
 *     "includeNegativeTests": true,
 *     "includeAuthTests": true,
 *     "includeBoundaryTests": true
 *   }
 * }
 * 
 * Response: {
 *   "specId": "...",
 *   "code": "...",
 *   "metadata": { ... },
 *   "testCases": [...]
 * }
 */
export async function generateAxiosTestsHandler(req: Request, res: Response): Promise<void> {
  try {
    const dto = validateGenerateAxiosTestsRequest(req.body);

    logger.info('MCP: Generate axios tests request', {
      specId: dto.specId,
      selection: dto.selection,
      options: dto.options,
    });

    // Call use case
    const testTemplateRepo = new InMemoryTestTemplateRepository();
    const result = await generateAxiosTests(
      {
        specId: dto.specId,
        selection: dto.selection,
        options: dto.options,
      },
      specRepository,
      testTemplateRepo
    );

    // Map to response DTO
    const response: GenerateAxiosTestsResponseDto = {
      specId: result.specId,
      code: result.code,
      metadata: {
        fileName: result.metadata.fileName,
        testCount: result.metadata.testCount,
        operationCount: result.metadata.operationCount,
        describeBlocks: result.metadata.describeBlocks,
      },
      testCases: result.testCases.map(tc => ({
        operationId: tc.operationId,
        testName: tc.name,
        type: tc.type,
        expectedStatusCodes: tc.expectedStatusCodes,
      })),
    };

    logger.info('MCP: Generate axios tests success', {
      specId: dto.specId,
      testCount: result.metadata.testCount,
      operationCount: result.metadata.operationCount,
    });

    res.json(response);
  } catch (error) {
    throw error;
  }
}
