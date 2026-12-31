/**
 * MCP Tool: Plan API Run
 * Phase 10 - MCP Tool Integration
 * 
 * This tool allows AI agents to plan test runs by selecting operations.
 * It delegates to the planRun use case and does not contain business logic.
 * 
 * Tool Name: swagger_plan_run
 * Input: { specId, envName, selection: { mode, tags?, operationIds? } }
 * Output: { runId, summary }
 */

import { planRun } from '../../../../application/execution/planRun.usecase';
import { SpecRepository } from '../../../../domain/repositories/SpecRepository';
import { EnvironmentRepository } from '../../../../domain/repositories/EnvironmentRepository';
import { RunPlanRepository } from '../../../../domain/repositories/RunPlanRepository';
import { TestTemplateRepository } from '../../../../domain/repositories/TestTemplateRepository';
import logger from '../../../logging/Logger';

/**
 * Selection mode for operations
 */
export type SelectionMode = 'single' | 'tag' | 'full';

/**
 * Operation selection configuration
 */
export interface OperationSelection {
    mode: SelectionMode;
    operationIds?: string[];
    tags?: string[];
}

/**
 * Input schema for the planApiRun MCP tool
 */
export interface PlanApiRunToolInput {
    specId: string;
    envName: string;
    selection: OperationSelection;
}

/**
 * Output schema for the planApiRun MCP tool
 */
export interface PlanApiRunToolOutput {
    runId: string;
    specId: string;
    envName: string;
    operationCount: number;
    testCount: number;
    summary: {
        selectedOperations: number;
        generatedTests: number;
        status: string;
    };
}

/**
 * Tool metadata for MCP registration
 */
export const planApiRunToolMetadata = {
    name: 'swagger_plan_run',
    description: 'Plan a test run by selecting API operations to test. Supports selecting single operations, all operations with specific tags, or all operations.',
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
            selection: {
                type: 'object',
                description: 'Operation selection criteria',
                properties: {
                    mode: {
                        type: 'string',
                        enum: ['single', 'tag', 'full'],
                        description: 'Selection mode: single (specific operations), tag (by tags), or full (all)',
                    },
                    operationIds: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'Required when mode is "single". List of operation IDs to include.',
                    },
                    tags: {
                        type: 'array',
                        items: { type: 'string' },
                        description: 'Required when mode is "tag". List of tags to filter operations by.',
                    },
                },
                required: ['mode'],
            },
        },
        required: ['specId', 'envName', 'selection'],
    },
};

/**
 * Create the planApiRun tool handler
 * 
 * @param specRepository - Repository for fetching specs
 * @param environmentRepository - Repository for fetching environments
 * @param runPlanRepository - Repository for persisting run plans
 * @param testTemplateRepository - Repository for test templates
 * @returns MCP tool handler function
 */
export function createPlanApiRunTool(
    specRepository: SpecRepository,
    environmentRepository: EnvironmentRepository,
    runPlanRepository: RunPlanRepository,
    testTemplateRepository: TestTemplateRepository
): (input: PlanApiRunToolInput) => Promise<PlanApiRunToolOutput> {
    return async (input: PlanApiRunToolInput): Promise<PlanApiRunToolOutput> => {
        logger.info('MCP Tool: swagger_plan_run called', {
            specId: input.specId,
            envName: input.envName,
            selection: input.selection,
        });

        // Validate input
        if (!input.specId || typeof input.specId !== 'string') {
            throw new Error('Invalid input: specId is required and must be a string');
        }
        if (!input.envName || typeof input.envName !== 'string') {
            throw new Error('Invalid input: envName is required and must be a string');
        }
        if (!input.selection || !input.selection.mode) {
            throw new Error('Invalid input: selection with mode is required');
        }

        // Validate selection mode constraints
        if (input.selection.mode === 'single' && (!input.selection.operationIds || input.selection.operationIds.length === 0)) {
            throw new Error('Invalid input: operationIds are required when mode is "single"');
        }
        if (input.selection.mode === 'tag' && (!input.selection.tags || input.selection.tags.length === 0)) {
            throw new Error('Invalid input: tags are required when mode is "tag"');
        }

        // Delegate to use case
        const runPlan = await planRun(
            {
                specId: input.specId,
                envName: input.envName,
                selection: input.selection,
            },
            specRepository,
            environmentRepository,
            runPlanRepository,
            testTemplateRepository
        );

        // Map to output format
        const output: PlanApiRunToolOutput = {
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

        logger.info('MCP Tool: swagger_plan_run success', {
            runId: runPlan.runId,
            operationCount: runPlan.tests.length,
        });

        return output;
    };
}

export default {
    metadata: planApiRunToolMetadata,
    createHandler: createPlanApiRunTool,
};
