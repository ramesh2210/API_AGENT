import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { EnvironmentRepository } from '../../domain/repositories/EnvironmentRepository';
import { RunPlanRepository } from '../../domain/repositories/RunPlanRepository';
import { RunReportRepository } from '../../domain/repositories/RunReportRepository';
import { RunPlan } from '../../domain/models/RunPlan';
import { RunReport, TestResult, AggregatedStatus } from '../../domain/models/RunReport';
import { Operation } from '../../domain/models/Operation';
import { executeOperation, ExecutionOverrides } from '../../infrastructure/http/AxiosExecutionAdapter';
import { NotFoundError } from '../../core/errors/NotFoundError';
import logger from '../../infrastructure/logging/Logger';
import { planRun } from './planRun.usecase';
import { InMemoryTestTemplateRepository } from '../../infrastructure/persistence/InMemoryTestTemplateRepository';
import llmClient from '../../infrastructure/llm/PayloadBuilderLlmClient';
import { pendingParametersStore } from '../../infrastructure/persistence/PendingParametersStore';
import { ParamsRequiredEvent } from '../../domain/models/ExecutionEvents';
import { generatePlaceholder } from '../../utils/schemaUtils';

export interface ExecuteRunInput {
  // Option 1: Execute existing plan
  runId?: string;

  // Option 2: Plan + Run in one call
  specId?: string;
  envName?: string;
  selection?: {
    mode: 'single' | 'tag' | 'full';
    operationIds?: string[];
    tags?: string[];
  };

  // Optional overrides for execution (useful for single operation runs)
  overrides?: ExecutionOverrides;
  // Optional per-operation overrides keyed by operationId
  operationOverrides?: Record<string, Partial<ExecutionOverrides>>;

  // If true, skip waiting for user input and use LLM suggestions directly
  // Useful for API-only usage (Postman, scripts) where there's no UI
  skipUserPrompt?: boolean;

  // Run options from the UI wizard
  options?: {
    includeNegativeTests?: boolean;
    includeAuthTests?: boolean;
    timeoutMs?: number;
    retries?: number;
  };
}

/**
 * Build a value for a parameter from its example/schema so required query
 * params are never silently omitted.
 */
function sampleParamValue(param: Operation['parameters'][number]): any {
  if (param.example !== undefined) return param.example;
  const schema: any = param.schema || {};
  if (schema.type === 'array') {
    const item = generatePlaceholder(schema.items || { type: 'string' }, param.name);
    return Array.isArray(item) ? item : [item];
  }
  return generatePlaceholder(schema.type ? schema : { type: 'string' }, param.name);
}

/**
 * Extract path parameter names from an operation path
 * 
 * @example
 * extractPathParams("/api/now/table/{tableName}") => ["tableName"]
 * extractPathParams("/users/{userId}/posts/{postId}") => ["userId", "postId"]
 */
function extractPathParams(path: string): string[] {
  const matches = path.match(/\{([^}]+)\}/g) || [];
  return matches.map(m => m.slice(1, -1)); // Remove { and }
}

/**
 * Detect missing path parameters by comparing required params with provided params
 * 
 * @param operation - The operation being executed
 * @param providedParams - Path parameters provided in overrides
 * @returns Array of missing parameter names
 */
function detectMissingPathParams(
  operation: Operation,
  providedParams?: Record<string, any>
): string[] {
  const required = extractPathParams(operation.path);
  if (required.length === 0) {
    return []; // No path parameters required
  }

  const provided = Object.keys(providedParams || {});
  return required.filter(param => !provided.includes(param));
}

/**
 * Phase 7: Execute Run Use Case
 * 
 * Executes HTTP calls defined by RunPlan using Axios.
 * For each TestCaseDefinition:
 * - Builds concrete request (URL, method, params, headers, body)
 * - Calls AxiosExecutionAdapter
 * - Compares status with expected
 * - Marks test passed/failed/error
 * - Builds RunReport and updates status
 */
export async function executeRun(
  input: ExecuteRunInput,
  specRepo: SpecRepository,
  envRepo: EnvironmentRepository,
  runPlanRepo: RunPlanRepository,
  runReportRepo: RunReportRepository
): Promise<RunReport> {
  logger.info('Executing run', { input });

  let runPlan: RunPlan | null = null;

  // Option 1: Use existing runId
  if (input.runId) {
    runPlan = await runPlanRepo.getById(input.runId);
    if (!runPlan) {
      throw new NotFoundError(`Run plan with id ${input.runId} not found`);
    }
  }
  // Option 2: Plan + Run
  else if (input.specId && input.envName && input.selection) {
    logger.info('Planning and executing in one call');
    const testTemplateRepo = new InMemoryTestTemplateRepository();
    runPlan = await planRun(
      {
        specId: input.specId,
        envName: input.envName,
        selection: input.selection,
        options: input.options,
      },
      specRepo,
      envRepo,
      runPlanRepo,
      testTemplateRepo
    );
  } else {
    throw new Error('Must provide either runId or (specId + envName + selection)');
  }

  // Update run status to 'running'
  runPlan.status = 'running';
  await runPlanRepo.update(runPlan);

  // Fetch spec and environment
  const spec = await specRepo.getById(runPlan.specId);
  if (!spec) {
    throw new NotFoundError(`Spec with id ${runPlan.specId} not found`);
  }

  const env = await envRepo.findBySpecAndName(runPlan.specId, runPlan.envName);
  if (!env) {
    throw new NotFoundError(`Environment ${runPlan.envName} not found for spec ${runPlan.specId}`);
  }

  // Build operation map for quick lookup
  const operationMap = new Map<string, Operation>();
  for (const op of spec.operations) {
    operationMap.set(op.operationId, op);
  }

  // Execute each test case
  const results: TestResult[] = [];
  const startedAt = new Date().toISOString();

  logger.info('Executing test cases', { testCount: runPlan.tests.length });

  for (const testCase of runPlan.tests) {
    const operation = operationMap.get(testCase.operationId);
    if (!operation) {
      results.push({
        testId: testCase.id,
        operationId: testCase.operationId,
        passed: false,
        error: `Operation ${testCase.operationId} not found in spec`,
      });
      continue;
    }

    try {
      // Build execution overrides from global input overrides and per-operation overrides
      const baseOverrides: ExecutionOverrides = { ...(input.overrides || {}) };

      // Resolve per-operation overrides using several possible keys so the
      // frontend can provide overrides keyed by operationId, by path, or by
      // a combined method+path string. This makes the matching resilient.
      let perOp: Partial<ExecutionOverrides> | undefined;
      if (input.operationOverrides) {
        const candidates = [
          testCase.operationId,
          operation.operationId,
          operation.path,
          `${operation.method.toLowerCase()} ${operation.path}`,
          `${operation.method.toUpperCase()} ${operation.path}`,
        ];

        logger.info('Attempting to match per-operation overrides', {
          operationId: testCase.operationId,
          candidates,
          availableKeys: Object.keys(input.operationOverrides)
        });

        for (const key of candidates) {
          if (!key) continue;
          if (input.operationOverrides[key]) {
            perOp = input.operationOverrides[key];
            logger.info('✓ Matched per-operation overrides', { operationId: testCase.operationId, matchedKey: key, overrides: perOp });
            break;
          }
          // sometimes keys in the overrides may not include a leading slash
          const keyNoLeading = key.replace(/^\//, '');
          if (input.operationOverrides[keyNoLeading]) {
            perOp = input.operationOverrides[keyNoLeading];
            logger.info('✓ Matched per-operation overrides (no-leading-slash)', { operationId: testCase.operationId, key: keyNoLeading, overrides: perOp });
            break;
          }
        }

        if (!perOp) {
          logger.warn('✗ No matching override found for operation', { operationId: testCase.operationId, path: operation.path });
        }
      }

      // Merge base overrides with per-operation overrides. For nested objects
      // like pathParams, prefer per-operation values but keep base values
      // when absent.
      const mergedPathParams = {
        ...(baseOverrides.pathParams || {}),
        ...(perOp?.pathParams || {}),
      };

      const overrides: ExecutionOverrides = {
        ...baseOverrides,
        ...(perOp || {}),
        pathParams: mergedPathParams,
        // UI sends `queryParams`, API clients may send `query` – accept both
        query: {
          ...(baseOverrides.query || {}),
          ...(baseOverrides.queryParams || {}),
          ...(perOp?.query || {}),
          ...(perOp?.queryParams || {}),
        },
      } as ExecutionOverrides;
      delete overrides.queryParams;

      if (input.options?.timeoutMs && !overrides.timeoutMs) overrides.timeoutMs = input.options.timeoutMs;
      if (input.options?.retries !== undefined && overrides.retries === undefined) {
        overrides.retries = input.options.retries;
      }

      // Fill required query params the user/AI didn't provide
      for (const p of operation.parameters || []) {
        if (p.in === 'query' && p.required && overrides.query![p.name] === undefined) {
          overrides.query![p.name] = sampleParamValue(p);
        }
      }

      logger.info('Final merged overrides for operation', {
        operationId: testCase.operationId,
        path: operation.path,
        pathParams: overrides.pathParams
      });

      // Phase 4: Smart Path Parameter Resolution with User Input
      // Detect missing path parameters and request user input with LLM suggestions
      const missingParams = detectMissingPathParams(operation, overrides.pathParams);

      if (missingParams.length > 0) {
        logger.warn('⚠️ Missing path parameters detected', {
          operationId: testCase.operationId,
          path: operation.path,
          missing: missingParams
        });

        // Get LLM suggestions as hints for user
        let llmSuggestions: Record<string, string> = {};
        try {
          llmSuggestions = await llmClient.suggestPathParams(
            operation.path,
            missingParams,
            {
              specTitle: spec.title,
              operationSummary: operation.summary,
              operationDescription: operation.description,
              hints: (env as any).metadata?.hints || {},
            }
          );

          logger.info('💡 AI generated parameter suggestions as hints', {
            operationId: testCase.operationId,
            suggestions: llmSuggestions,
          });
        } catch (error) {
          logger.warn('⚠️ Failed to get AI suggestions, will request without hints', {
            operationId: testCase.operationId,
            error: error instanceof Error ? error.message : String(error),
          });
        }

        // Decide whether to wait for user input or use LLM suggestions directly
        // Skip user prompt if:
        // 1. skipUserPrompt flag is set (API-only usage)
        // 2. LLM suggestions are available (can proceed automatically)
        const shouldSkipUserPrompt = input.skipUserPrompt || Object.keys(llmSuggestions).length > 0;

        if (shouldSkipUserPrompt && Object.keys(llmSuggestions).length > 0) {
          // Use LLM suggestions directly
          logger.info('🤖 Using AI-generated path parameters (skipUserPrompt mode)', {
            operationId: testCase.operationId,
            pathParams: llmSuggestions,
          });
          overrides.pathParams = {
            ...overrides.pathParams,
            ...llmSuggestions,
          };
        } else if (shouldSkipUserPrompt) {
          // No LLM suggestions and skipUserPrompt - skip this test
          logger.warn('⏭️ Skipping test - no path parameters available (skipUserPrompt mode)', {
            operationId: testCase.operationId,
          });
          results.push({
            testId: testCase.id,
            operationId: testCase.operationId,
            passed: false,
            error: 'Missing path parameters and skipUserPrompt is enabled',
          });
          continue; // Skip to next test case
        } else {
          // Wait for user to provide parameters (UI mode)
          logger.info('⏸️  Pausing execution to request path parameters from user', {
            operationId: testCase.operationId,
            runId: runPlan.runId,
          });

          const paramEvent: ParamsRequiredEvent = {
            runId: runPlan.runId,
            type: 'execution-paused-params-required',
            timestamp: new Date().toISOString(),
            data: {
              operationId: testCase.operationId,
              operationPath: operation.path,
              operationSummary: operation.summary,
              missingParams: missingParams.map(paramName => ({
                name: paramName,
                description: operation.parameters.find(p => p.name === paramName)?.description,
                llmSuggestion: llmSuggestions[paramName],
                required: true,
              })),
              testCaseId: testCase.id,
            },
          };

          // Wait for user to provide parameters (will pause here until user responds)
          try {
            const userProvidedParams = await pendingParametersStore.requestParameters(paramEvent);

            // Merge user-provided params into pathParams
            overrides.pathParams = {
              ...overrides.pathParams,
              ...userProvidedParams,
            };

            logger.info('✓ Path parameters provided by user', {
              operationId: testCase.operationId,
              pathParams: overrides.pathParams,
              userProvided: true,
            });
          } catch (error) {
            logger.error('❌ Failed to get path parameters from user', {
              operationId: testCase.operationId,
              error: error instanceof Error ? error.message : String(error),
            });

            // Fall back to LLM suggestions if available, otherwise skip test
            if (Object.keys(llmSuggestions).length > 0) {
              logger.warn('⚠️ Using AI suggestions as fallback', {
                operationId: testCase.operationId,
              });
              overrides.pathParams = {
                ...overrides.pathParams,
                ...llmSuggestions,
              };
            } else {
              // Skip this test case
              results.push({
                testId: testCase.id,
                operationId: testCase.operationId,
                passed: false,
                error: 'Missing path parameters and no user input provided',
              });
              continue; // Skip to next test case
            }
          }
        }
      }

      // Apply test-type-specific modifications
      if (testCase.type === 'auth') {
        // For auth tests, remove credentials to trigger 401/403
        logger.info('Auth test detected - removing credentials', { testId: testCase.id });
        overrides.skipAuth = true;
        overrides.auth = undefined;
      } else if (testCase.type === 'negative' || (testCase.type as string) === 'validation') {
        // For validation tests, use the provided empty/invalid payload
        if (testCase.payload !== undefined) {
          overrides.body = testCase.payload;
          logger.info('Validation test detected - using test payload', { testId: testCase.id, payload: testCase.payload });
        }
      } else if (testCase.payload) {
        // For happy path tests, use payload if provided
        overrides.body = testCase.payload;
      }

      // No body supplied for an operation that needs one → build it from the schema
      if (
        testCase.type !== 'negative' &&
        (overrides.body === undefined || overrides.body === null) &&
        operation.requestBody
      ) {
        overrides.body =
          operation.requestBody.example !== undefined
            ? operation.requestBody.example
            : generatePlaceholder(operation.requestBody.schema);
      }

      // Execute the operation with the merged overrides
      const execResult = await executeOperation(operation, env, overrides, spec.servers || []);

      // Check if status code matches expected
      const statusMatch = testCase.expectedStatusCodes.includes(execResult.status);

      results.push({
        testId: testCase.id,
        operationId: testCase.operationId,
        passed: statusMatch,
        expectedStatusCodes: testCase.expectedStatusCodes,
        testName: testCase.name,
        statusCode: execResult.status,
        durationMs: execResult.durationMs,
        request: execResult.request,
        response: {
          status: execResult.status,
          statusText: execResult.statusText,
          headers: execResult.headers,
          body: execResult.body,
        },
      });

      logger.info('Test case executed', {
        testId: testCase.id,
        operationId: testCase.operationId,
        passed: statusMatch,
        status: execResult.status,
      });
    } catch (error: any) {
      results.push({
        testId: testCase.id,
        operationId: testCase.operationId,
        passed: false,
        expectedStatusCodes: testCase.expectedStatusCodes,
        testName: testCase.name,
        // Keep method/path so the UI shows the right badge even when no request completed
        request: { method: operation.method, url: operation.path },
        error: error.message || String(error),
      });

      logger.error('Test case execution failed', {
        testId: testCase.id,
        operationId: testCase.operationId,
        error: error.message,
      });
    }
  }

  const finishedAt = new Date().toISOString();

  // Build run report
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed && !r.error).length;
  const errors = results.filter((r) => r.error).length;

  // Compute aggregates by tag, method, path
  const aggregates = computeAggregates(results, spec.operations);

  const report: RunReport = {
    runId: runPlan.runId,
    specId: runPlan.specId,
    envName: runPlan.envName,
    total: results.length,
    passed,
    failed,
    errors,
    results,
    startedAt,
    finishedAt,
    aggregates,
  };

  // Save report
  await runReportRepo.save(report);

  // Update run plan status
  runPlan.status = errors > 0 ? 'failed' : 'completed';
  await runPlanRepo.update(runPlan);

  logger.info('Run execution completed', {
    runId: runPlan.runId,
    total: report.total,
    passed: report.passed,
    failed: report.failed,
    errors: report.errors,
  });

  return report;
}

/**
 * Compute aggregated status by tag, method, and path.
 * Phase 11 - Basic Reporting
 */
function computeAggregates(results: TestResult[], operations: Operation[]): AggregatedStatus {
  const byTag: Record<string, { total: number; passed: number; failed: number; errors: number }> = {};
  const byMethod: Record<string, { total: number; passed: number; failed: number; errors: number }> = {};
  const byPath: Record<string, { total: number; passed: number; failed: number; errors: number }> = {};

  // Build operation lookup map
  const opMap = new Map<string, Operation>();
  for (const op of operations) {
    opMap.set(op.operationId, op);
  }

  // Aggregate by tag, method, path
  for (const result of results) {
    const op = opMap.get(result.operationId);
    if (!op) continue;

    const isPassed = result.passed;
    const isFailed = !result.passed && !result.error;
    const isError = !!result.error;

    // By Method
    if (!byMethod[op.method]) {
      byMethod[op.method] = { total: 0, passed: 0, failed: 0, errors: 0 };
    }
    byMethod[op.method].total++;
    if (isPassed) byMethod[op.method].passed++;
    if (isFailed) byMethod[op.method].failed++;
    if (isError) byMethod[op.method].errors++;

    // By Path
    if (!byPath[op.path]) {
      byPath[op.path] = { total: 0, passed: 0, failed: 0, errors: 0 };
    }
    byPath[op.path].total++;
    if (isPassed) byPath[op.path].passed++;
    if (isFailed) byPath[op.path].failed++;
    if (isError) byPath[op.path].errors++;

    // By Tag
    for (const tag of op.tags || []) {
      if (!byTag[tag]) {
        byTag[tag] = { total: 0, passed: 0, failed: 0, errors: 0 };
      }
      byTag[tag].total++;
      if (isPassed) byTag[tag].passed++;
      if (isFailed) byTag[tag].failed++;
      if (isError) byTag[tag].errors++;
    }
  }

  return { byTag, byMethod, byPath };
}

export default executeRun;
