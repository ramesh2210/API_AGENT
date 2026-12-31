/**
 * Swagger MCP Tools - Index/Export
 * Phase 10 - MCP Tool Integration
 * 
 * This module exports all Swagger MCP tools and provides a registration function
 * to add all tools to the McpToolRegistry.
 */

import listOperationsTool, {
    createListOperationsTool,
    listOperationsToolMetadata,
    ListOperationsToolInput,
    ListOperationsToolOutput,
} from './listOperations.tool';

import planApiRunTool, {
    createPlanApiRunTool,
    planApiRunToolMetadata,
    PlanApiRunToolInput,
    PlanApiRunToolOutput,
} from './planApiRun.tool';

import executeOperationTool, {
    createExecuteOperationTool,
    executeOperationToolMetadata,
    ExecuteOperationToolInput,
    ExecuteOperationToolOutput,
} from './executeOperation.tool';

import generateAxiosTestsTool, {
    createGenerateAxiosTestsTool,
    generateAxiosTestsToolMetadata,
    GenerateAxiosTestsToolInput,
    GenerateAxiosTestsToolOutput,
} from './generateAxiosTests.tool';

import { McpToolRegistry } from '../../common/McpToolRegistry';
import { SpecRepository } from '../../../../domain/repositories/SpecRepository';
import { EnvironmentRepository } from '../../../../domain/repositories/EnvironmentRepository';
import { RunPlanRepository } from '../../../../domain/repositories/RunPlanRepository';
import { RunReportRepository } from '../../../../domain/repositories/RunReportRepository';
import { TestTemplateRepository } from '../../../../domain/repositories/TestTemplateRepository';
import logger from '../../../logging/Logger';

/**
 * Tool definition structure
 */
export interface McpToolDefinition {
    name: string;
    description: string;
    inputSchema: object;
}

/**
 * All available Swagger MCP tools metadata
 */
export const swaggerMcpTools: McpToolDefinition[] = [
    listOperationsToolMetadata,
    planApiRunToolMetadata,
    executeOperationToolMetadata,
    generateAxiosTestsToolMetadata,
];

/**
 * Dependencies required for registering all Swagger MCP tools
 */
export interface SwaggerMcpToolDependencies {
    specRepository: SpecRepository;
    environmentRepository: EnvironmentRepository;
    runPlanRepository: RunPlanRepository;
    runReportRepository: RunReportRepository;
    testTemplateRepository: TestTemplateRepository;
}

/**
 * Register all Swagger MCP tools with the provided registry
 * 
 * @param registry - The MCP tool registry to register tools with
 * @param deps - Repository dependencies
 */
export function registerSwaggerMcpTools(
    registry: McpToolRegistry,
    deps: SwaggerMcpToolDependencies
): void {
    logger.info('Registering Swagger MCP tools');

    // Register listOperations tool
    registry.register(
        listOperationsToolMetadata.name,
        createListOperationsTool(deps.specRepository)
    );
    logger.info(`Registered MCP tool: ${listOperationsToolMetadata.name}`);

    // Register planApiRun tool
    registry.register(
        planApiRunToolMetadata.name,
        createPlanApiRunTool(
            deps.specRepository,
            deps.environmentRepository,
            deps.runPlanRepository,
            deps.testTemplateRepository
        )
    );
    logger.info(`Registered MCP tool: ${planApiRunToolMetadata.name}`);

    // Register executeOperation tool
    registry.register(
        executeOperationToolMetadata.name,
        createExecuteOperationTool(
            deps.specRepository,
            deps.environmentRepository,
            deps.runPlanRepository,
            deps.runReportRepository
        )
    );
    logger.info(`Registered MCP tool: ${executeOperationToolMetadata.name}`);

    // Register generateAxiosTests tool
    registry.register(
        generateAxiosTestsToolMetadata.name,
        createGenerateAxiosTestsTool(
            deps.specRepository,
            deps.testTemplateRepository
        )
    );
    logger.info(`Registered MCP tool: ${generateAxiosTestsToolMetadata.name}`);

    logger.info(`All Swagger MCP tools registered (${swaggerMcpTools.length} tools)`);
}

/**
 * Get metadata for all registered Swagger MCP tools
 */
export function getSwaggerMcpToolsMetadata(): McpToolDefinition[] {
    return swaggerMcpTools;
}

// Re-export individual tools for direct access
export {
    // List Operations
    listOperationsTool,
    createListOperationsTool,
    listOperationsToolMetadata,
    ListOperationsToolInput,
    ListOperationsToolOutput,

    // Plan API Run
    planApiRunTool,
    createPlanApiRunTool,
    planApiRunToolMetadata,
    PlanApiRunToolInput,
    PlanApiRunToolOutput,

    // Execute Operation
    executeOperationTool,
    createExecuteOperationTool,
    executeOperationToolMetadata,
    ExecuteOperationToolInput,
    ExecuteOperationToolOutput,

    // Generate Axios Tests
    generateAxiosTestsTool,
    createGenerateAxiosTestsTool,
    generateAxiosTestsToolMetadata,
    GenerateAxiosTestsToolInput,
    GenerateAxiosTestsToolOutput,
};

export default {
    tools: swaggerMcpTools,
    register: registerSwaggerMcpTools,
    getMetadata: getSwaggerMcpToolsMetadata,
};
