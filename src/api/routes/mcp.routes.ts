/**
 * MCP Routes - HTTP bridge endpoints for MCP tools (agents).
 * Phase 10 - MCP Tool Integration (Hybrid Tool Surface)
 * 
 * These routes provide agent-friendly HTTP APIs that expose the same
 * functionality as traditional REST APIs, calling the same use cases.
 * 
 * Includes:
 * - Generic MCP protocol endpoints (tool discovery, invocation)
 * - Swagger-specific MCP endpoints
 */

import { Router } from 'express';
import {
  listOperationsHandler,
  planRunHandler,
  executeOperationHandler,
  generateAxiosTestsHandler,
} from '../controllers/mcp/swaggerMcp.controller';
import {
  listToolsHandler,
  invokeToolHandler,
  getToolMetadataHandler,
  mcpHealthHandler,
} from '../controllers/mcp/genericMcp.controller';

const router = Router();

// ========== Generic MCP Protocol Endpoints ==========

/**
 * GET /api/mcp/health
 * 
 * Health check for MCP server.
 */
router.get('/health', mcpHealthHandler);

/**
 * GET /api/mcp/tools
 * 
 * List all available MCP tools with metadata (discovery endpoint).
 */
router.get('/tools', listToolsHandler);

/**
 * GET /api/mcp/tool/:name
 * 
 * Get metadata for a specific MCP tool.
 */
router.get('/tool/:name', getToolMetadataHandler);

/**
 * POST /api/mcp/invoke
 * 
 * Generic tool invocation endpoint.
 * Body: { "toolName": "...", "input": { ... } }
 */
router.post('/invoke', invokeToolHandler);

// ========== Swagger-Specific MCP Endpoints ==========

/**
 * POST /api/mcp/swagger/list-operations
 * 
 * List all operations in a spec (for agent to choose from).
 * Body: { "specId": "spec-123" }
 */
router.post('/swagger/list-operations', listOperationsHandler);

/**
 * POST /api/mcp/swagger/plan-run
 * 
 * Plan a test run with selected operations.
 * Body: {
 *   "specId": "spec-123",
 *   "envName": "qa",
 *   "selection": { "mode": "tag", "tags": ["Accounts"] }
 * }
 */
router.post('/swagger/plan-run', planRunHandler);

/**
 * POST /api/mcp/swagger/execute-operation
 * 
 * Execute a single operation with optional overrides.
 * Body: {
 *   "specId": "spec-123",
 *   "envName": "qa",
 *   "operationId": "GET_/customers",
 *   "overrides": { ... }
 * }
 */
router.post('/swagger/execute-operation', executeOperationHandler);

/**
 * POST /api/mcp/swagger/generate-axios-tests
 * 
 * Generate Axios + Jest test code (agent variant).
 * Body: {
 *   "specId": "spec-123",
 *   "selection": { "mode": "tag", "tags": ["Payments"] },
 *   "options": { ... }
 * }
 */
router.post('/swagger/generate-axios-tests', generateAxiosTestsHandler);

export default router;
