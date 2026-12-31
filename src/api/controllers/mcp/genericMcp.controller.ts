/**
 * Generic MCP Controller
 * Phase 10 - MCP Tool Integration
 * 
 * This controller handles generic MCP protocol operations like tool discovery,
 * tool listing, and generic tool invocation. It complements the swagger-specific
 * MCP controller by providing protocol-level operations.
 */

import { Request, Response } from 'express';
import mcpToolRegistry from '../../../infrastructure/mcp/common/McpToolRegistry';
import { getSwaggerMcpToolsMetadata, McpToolDefinition } from '../../../infrastructure/mcp/swagger/tools';
import logger from '../../../infrastructure/logging/Logger';

/**
 * Response DTO for listing available MCP tools
 */
interface ListToolsResponseDto {
    tools: McpToolDefinition[];
    count: number;
    serverInfo: {
        name: string;
        version: string;
        description: string;
    };
}

/**
 * Request DTO for invoking an MCP tool
 */
interface InvokeToolRequestDto {
    toolName: string;
    input: any;
}

/**
 * Response DTO for tool invocation
 */
interface InvokeToolResponseDto {
    success: boolean;
    toolName: string;
    result?: any;
    error?: string;
    durationMs: number;
}

/**
 * GET /api/mcp/tools
 * 
 * List all available MCP tools with their metadata.
 * This is the discovery endpoint for MCP clients.
 */
export async function listToolsHandler(req: Request, res: Response): Promise<void> {
    try {
        logger.info('MCP: List tools request');

        const tools = getSwaggerMcpToolsMetadata();

        const response: ListToolsResponseDto = {
            tools,
            count: tools.length,
            serverInfo: {
                name: 'swagger-ai-agent',
                version: '1.0.0',
                description: 'MCP server for Swagger/OpenAPI operations, test planning, execution, and code generation',
            },
        };

        logger.info('MCP: List tools success', { count: tools.length });

        res.json(response);
    } catch (error) {
        throw error;
    }
}

/**
 * POST /api/mcp/invoke
 * 
 * Invoke an MCP tool by name with the provided input.
 * This is a generic invocation endpoint for any registered MCP tool.
 * 
 * Body: { "toolName": "swagger_list_operations", "input": { "specId": "..." } }
 */
export async function invokeToolHandler(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();

    try {
        const { toolName, input } = req.body as InvokeToolRequestDto;

        // Validate request
        if (!toolName || typeof toolName !== 'string') {
            res.status(400).json({
                success: false,
                toolName: toolName || 'unknown',
                error: 'Invalid request: toolName is required and must be a string',
                durationMs: Date.now() - startTime,
            } as InvokeToolResponseDto);
            return;
        }

        logger.info('MCP: Invoke tool request', { toolName, input });

        // Get tool handler from registry
        const handler = mcpToolRegistry.get(toolName);
        if (!handler) {
            logger.warn('MCP: Tool not found', { toolName });
            res.status(404).json({
                success: false,
                toolName,
                error: `Tool not found: ${toolName}`,
                durationMs: Date.now() - startTime,
            } as InvokeToolResponseDto);
            return;
        }

        // Invoke the tool
        const result = await handler(input);

        const response: InvokeToolResponseDto = {
            success: true,
            toolName,
            result,
            durationMs: Date.now() - startTime,
        };

        logger.info('MCP: Invoke tool success', {
            toolName,
            durationMs: response.durationMs
        });

        res.json(response);
    } catch (error: any) {
        const durationMs = Date.now() - startTime;
        const toolName = req.body?.toolName || 'unknown';

        logger.error('MCP: Invoke tool failed', {
            toolName,
            error: error.message,
            durationMs
        });

        res.status(500).json({
            success: false,
            toolName,
            error: error.message || 'Internal server error',
            durationMs,
        } as InvokeToolResponseDto);
    }
}

/**
 * GET /api/mcp/tool/:name
 * 
 * Get metadata for a specific MCP tool by name.
 */
export async function getToolMetadataHandler(req: Request, res: Response): Promise<void> {
    try {
        const { name } = req.params;

        logger.info('MCP: Get tool metadata request', { toolName: name });

        const tools = getSwaggerMcpToolsMetadata();
        const tool = tools.find(t => t.name === name);

        if (!tool) {
            res.status(404).json({
                error: `Tool not found: ${name}`,
                availableTools: tools.map(t => t.name),
            });
            return;
        }

        logger.info('MCP: Get tool metadata success', { toolName: name });

        res.json(tool);
    } catch (error) {
        throw error;
    }
}

/**
 * GET /api/mcp/health
 * 
 * Health check endpoint for MCP server.
 */
export async function mcpHealthHandler(req: Request, res: Response): Promise<void> {
    const registeredTools = mcpToolRegistry.list();

    res.json({
        status: 'healthy',
        server: 'swagger-ai-agent-mcp',
        version: '1.0.0',
        registeredTools: registeredTools.length,
        toolNames: registeredTools,
        timestamp: new Date().toISOString(),
    });
}

export default {
    listToolsHandler,
    invokeToolHandler,
    getToolMetadataHandler,
    mcpHealthHandler,
};
