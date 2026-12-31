/**
 * MCP Tool: Execute Operation
 * Phase 10 - MCP Tool Integration
 * 
 * This tool allows AI agents to execute a single API operation with optional overrides.
 * It delegates to the executeRun use case and does not contain business logic.
 * 
 * Tool Name: swagger_execute_operation
 * Input: { specId, envName, operationId, overrides? }
 * Output: { operationId, method, path, request, response, timing, result }
 */

import { executeRun } from '../../../../application/execution/executeRun.usecase';
import { SpecRepository } from '../../../../domain/repositories/SpecRepository';
import { EnvironmentRepository } from '../../../../domain/repositories/EnvironmentRepository';
import { RunPlanRepository } from '../../../../domain/repositories/RunPlanRepository';
import { RunReportRepository } from '../../../../domain/repositories/RunReportRepository';
import logger from '../../../logging/Logger';

/**
 * Override configuration for operation execution
 */
export interface ExecuteOperationOverrides {
    pathParams?: Record<string, string>;
    query?: Record<string, any>;
    headers?: Record<string, string>;
    body?: any;
    auth?: {
        username: string;
        password: string;
    };
}

/**
 * Input schema for the executeOperation MCP tool
 */
export interface ExecuteOperationToolInput {
    specId: string;
    envName: string;
    operationId: string;
    overrides?: ExecuteOperationOverrides;
}

/**
 * Output schema for the executeOperation MCP tool
 */
export interface ExecuteOperationToolOutput {
    operationId: string;
    method: string;
    path: string;
    request: {
        url: string;
        method: string;
        headers?: Record<string, string>;
        params?: Record<string, any>;
        body?: any;
    };
    response: {
        status: number;
        statusText: string;
        headers?: Record<string, string>;
        body?: any;
    };
    timing: {
        durationMs: number;
    };
    result: 'success' | 'failed' | 'error';
}

/**
 * Tool metadata for MCP registration
 */
export const executeOperationToolMetadata = {
    name: 'swagger_execute_operation',
    description: 'Execute a single API operation from the spec. Supports path parameters, query parameters, headers, and body overrides.',
    inputSchema: {
        type: 'object',
        properties: {
            specId: {
                type: 'string',
                description: 'The unique identifier of the imported Swagger/OpenAPI spec',
            },
            envName: {
                type: 'string',
                description: 'The environment name (e.g., dev, qa, staging, prod)',
            },
            operationId: {
                type: 'string',
                description: 'The operation ID to execute (e.g., "GET_/customers" or "createUser")',
            },
            overrides: {
                type: 'object',
                description: 'Optional overrides for the request',
                properties: {
                    pathParams: {
                        type: 'object',
                        description: 'Path parameter values (e.g., { "id": "123" })',
                    },
                    query: {
                        type: 'object',
                        description: 'Query parameter values',
                    },
                    headers: {
                        type: 'object',
                        description: 'Additional headers to include',
                    },
                    body: {
                        description: 'Request body (for POST, PUT, PATCH)',
                    },
                    auth: {
                        type: 'object',
                        properties: {
                            username: { type: 'string' },
                            password: { type: 'string' },
                        },
                        description: 'Basic auth credentials',
                    },
                },
            },
        },
        required: ['specId', 'envName', 'operationId'],
    },
};

/**
 * Create the executeOperation tool handler
 * 
 * @param specRepository - Repository for fetching specs
 * @param environmentRepository - Repository for fetching environments
 * @param runPlanRepository - Repository for persisting run plans
 * @param runReportRepository - Repository for persisting run reports
 * @returns MCP tool handler function
 */
export function createExecuteOperationTool(
    specRepository: SpecRepository,
    environmentRepository: EnvironmentRepository,
    runPlanRepository: RunPlanRepository,
    runReportRepository: RunReportRepository
): (input: ExecuteOperationToolInput) => Promise<ExecuteOperationToolOutput> {
    return async (input: ExecuteOperationToolInput): Promise<ExecuteOperationToolOutput> => {
        logger.info('MCP Tool: swagger_execute_operation called', {
            specId: input.specId,
            envName: input.envName,
            operationId: input.operationId,
        });

        // Validate input
        if (!input.specId || typeof input.specId !== 'string') {
            throw new Error('Invalid input: specId is required and must be a string');
        }
        if (!input.envName || typeof input.envName !== 'string') {
            throw new Error('Invalid input: envName is required and must be a string');
        }
        if (!input.operationId || typeof input.operationId !== 'string') {
            throw new Error('Invalid input: operationId is required and must be a string');
        }

        // Delegate to executeRun use case with single mode
        const runReport = await executeRun(
            {
                specId: input.specId,
                envName: input.envName,
                selection: {
                    mode: 'single',
                    operationIds: [input.operationId],
                },
                overrides: input.overrides,
            },
            specRepository,
            environmentRepository,
            runPlanRepository,
            runReportRepository
        );

        // Extract single test result
        const testResult = runReport.results[0];
        if (!testResult) {
            throw new Error(`No test result for operation ${input.operationId}`);
        }

        // Map to output format
        const output: ExecuteOperationToolOutput = {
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

        logger.info('MCP Tool: swagger_execute_operation success', {
            operationId: input.operationId,
            status: testResult.statusCode,
            result: output.result,
        });

        return output;
    };
}

export default {
    metadata: executeOperationToolMetadata,
    createHandler: createExecuteOperationTool,
};
