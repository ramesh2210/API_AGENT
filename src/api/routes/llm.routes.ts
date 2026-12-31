/**
 * LLM Routes - Endpoints for LLM-assisted operations.
 * Phase 9 - LLM-Assisted Payload Builder
 */

import { Router } from 'express';
import {
    buildPayloadHandler,
    getLlmStatusHandler,
    suggestPathParamsHandler,
    batchBuildPayloadHandler
} from '../controllers/llm.controller';

const router = Router();

/**
 * POST /api/llm/build-payload
 * 
 * Build request payload from schema with optional LLM assistance.
 * Supports two modes:
 * - 'schema-only': Build purely from schema examples/defaults/placeholders
 * - 'schema-with-llm': Use LLM to enrich missing required fields
 */
router.post('/build-payload', buildPayloadHandler);

/**
 * POST /api/llm/batch-build-payload
 * 
 * Build request payloads for multiple operations in batch.
 * Useful when user selects multiple operations and wants payloads for all.
 */
router.post('/batch-build-payload', batchBuildPayloadHandler);

/**
 * GET /api/llm/status
 * 
 * Get LLM availability and provider information.
 * Returns provider type (groq/openai/openrouter/ollama) and model name.
 */
router.get('/status', getLlmStatusHandler);

/**
 * POST /api/llm/suggest-path-params
 * 
 * Suggest path parameter values using LLM based on operation context.
 * Used for smart path parameter resolution during execution.
 */
router.post('/suggest-path-params', suggestPathParamsHandler);

export default router;

