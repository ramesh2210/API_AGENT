/**
 * MCP Tool: Generate Axios Tests
 * Phase 10 - MCP Tool Integration
 * 
 * This tool allows AI agents to generate Axios + Jest test code from a spec.
 * It delegates to the generateAxiosTests use case and does not contain business logic.
 * 
 * Tool Name: swagger_generate_axios_tests
 * Input: { specId, selection, options? }
 * Output: { specId, code, metadata, testCases }
 */

import { generateAxiosTests } from '../../../../application/testgen/generateAxiosTests.usecase';
import { SpecRepository } from '../../../../domain/repositories/SpecRepository';
import { TestTemplateRepository } from '../../../../domain/repositories/TestTemplateRepository';
import logger from '../../../logging/Logger';

/**
 * Selection mode for operations
 */
export type SelectionMode = 'single' | 'tag' | 'full';

/**
 * Selection configuration for test generation
 */
export interface GenerateTestsSelection {
    mode: SelectionMode;
    operationIds?: string[];
    tags?: string[];
}

/**
 * Options for test generation
 */
export interface GenerateTestsOptions {
    includeNegativeTests?: boolean;
    includeAuthTests?: boolean;
    includeBoundaryTests?: boolean;
    framework?: 'jest' | 'mocha';
    groupBy?: 'path' | 'tag' | 'operation';
}

/**
 * Input schema for the generateAxiosTests MCP tool
 */
export interface GenerateAxiosTestsToolInput {
    specId: string;
    selection: GenerateTestsSelection;
    options?: GenerateTestsOptions;
}

/**
 * Test case metadata in output
 */
export interface TestCaseOutput {
    operationId: string;
    testName: string;
    type: string;
    expectedStatusCodes: number[];
}

/**
 * Output schema for the generateAxiosTests MCP tool
 */
export interface GenerateAxiosTestsToolOutput {
    specId: string;
    code: string;
    metadata: {
        fileName: string;
        testCount: number;
        operationCount: number;
        describeBlocks: number;
    };
    testCases: TestCaseOutput[];
}

/**
 * Tool metadata for MCP registration
 */
export const generateAxiosTestsToolMetadata = {
    name: 'swagger_generate_axios_tests',
    description: 'Generate Axios + Jest test code from a Swagger/OpenAPI specification. Supports negative tests, auth tests, and boundary tests.',
    inputSchema: {
        type: 'object',
        properties: {
            specId: {
                type: 'string',
                description: 'The unique identifier of the imported Swagger/OpenAPI spec',
            },
            selection: {
                type: 'object',
                description: 'Operation selection criteria for test generation',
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
            options: {
                type: 'object',
                description: 'Optional test generation configuration',
                properties: {
                    includeNegativeTests: {
                        type: 'boolean',
                        description: 'Include negative test cases (invalid inputs, error scenarios)',
                        default: true,
                    },
                    includeAuthTests: {
                        type: 'boolean',
                        description: 'Include authentication test cases',
                        default: true,
                    },
                    includeBoundaryTests: {
                        type: 'boolean',
                        description: 'Include boundary test cases (edge cases, limits)',
                        default: true,
                    },
                    framework: {
                        type: 'string',
                        enum: ['jest', 'mocha'],
                        description: 'Test framework to use',
                        default: 'jest',
                    },
                    groupBy: {
                        type: 'string',
                        enum: ['path', 'tag', 'operation'],
                        description: 'How to group test cases in describe blocks',
                        default: 'path',
                    },
                },
            },
        },
        required: ['specId', 'selection'],
    },
};

/**
 * Create the generateAxiosTests tool handler
 * 
 * @param specRepository - Repository for fetching specs
 * @param testTemplateRepository - Repository for test templates
 * @returns MCP tool handler function
 */
export function createGenerateAxiosTestsTool(
    specRepository: SpecRepository,
    testTemplateRepository: TestTemplateRepository
): (input: GenerateAxiosTestsToolInput) => Promise<GenerateAxiosTestsToolOutput> {
    return async (input: GenerateAxiosTestsToolInput): Promise<GenerateAxiosTestsToolOutput> => {
        logger.info('MCP Tool: swagger_generate_axios_tests called', {
            specId: input.specId,
            selection: input.selection,
            options: input.options,
        });

        // Validate input
        if (!input.specId || typeof input.specId !== 'string') {
            throw new Error('Invalid input: specId is required and must be a string');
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
        const result = await generateAxiosTests(
            {
                specId: input.specId,
                selection: input.selection,
                options: input.options,
            },
            specRepository,
            testTemplateRepository
        );

        // Map to output format
        const output: GenerateAxiosTestsToolOutput = {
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

        logger.info('MCP Tool: swagger_generate_axios_tests success', {
            specId: input.specId,
            testCount: result.metadata.testCount,
            operationCount: result.metadata.operationCount,
        });

        return output;
    };
}

export default {
    metadata: generateAxiosTestsToolMetadata,
    createHandler: createGenerateAxiosTestsTool,
};
