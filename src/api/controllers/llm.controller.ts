/**
 * LLM Controller - Handles LLM-assisted payload building requests.
 * Phase 9 - LLM-Assisted Payload Builder
 */

import { Request, Response } from 'express';
import { BuildPayloadFromSchemaUseCase } from '../../application/llm/buildPayloadFromSchema.usecase';
import { BatchGeneratePayloadsUseCase } from '../../application/llm/batchGeneratePayloads.usecase';
import { validateBuildPayloadRequest } from '../validators/llm.validator';
import { specRepository } from '../../infrastructure/persistence';
import llmClient from '../../infrastructure/llm/PayloadBuilderLlmClient';
import { BuildPayloadResponseDto, MissingFieldDto } from '../dto/llm.dto';
import logger from '../../infrastructure/logging/Logger';

/**
 * POST /api/llm/build-payload
 * 
 * Build request payload from schema with optional LLM assistance.
 * 
 * Request body:
 * {
 *   "specId": "spec-123",
 *   "operationId": "POST_/customers",
 *   "mode": "schema-with-llm",
 *   "hints": {
 *     "locale": "IN",
 *     "domain": "banking"
 *   }
 * }
 * 
 * Response:
 * {
 *   "payload": { ... },
 *   "source": { "type": "llm-assisted", "details": "..." },
 *   "metadata": {
 *     "operationId": "POST_/customers",
 *     "method": "POST",
 *     "path": "/customers",
 *     "contentType": "application/json",
 *     "missingFields": [],
 *     "llmUsed": true
 *   }
 * }
 */
export async function buildPayloadHandler(req: Request, res: Response): Promise<void> {
  try {
    // Validate request
    const dto = validateBuildPayloadRequest(req.body);

    logger.info('LLM Controller: Build payload request', {
      specId: dto.specId,
      operationId: dto.operationId,
      mode: dto.mode,
    });

    // Execute use case
    const useCase = new BuildPayloadFromSchemaUseCase(specRepository, llmClient);
    const result = await useCase.execute({
      specId: dto.specId,
      operationId: dto.operationId,
      mode: dto.mode,
      hints: dto.hints,
    });

    // Map to response DTO
    const response: BuildPayloadResponseDto = {
      payload: result.payload,
      pathParams: result.pathParams,
      queryParams: result.queryParams,
      source: result.source,
      metadata: {
        operationId: result.metadata.operationId,
        method: result.metadata.method,
        path: result.metadata.path,
        contentType: result.metadata.contentType,
        missingFields: result.metadata.missingFields?.map(
          (f): MissingFieldDto => ({
            field: f.field,
            path: f.path,
            schemaType: f.schema?.type,
          })
        ),
        llmUsed: result.metadata.llmUsed,
      },
    };

    logger.info('LLM Controller: Build payload success', {
      specId: dto.specId,
      operationId: dto.operationId,
      llmUsed: result.metadata.llmUsed,
      hasPayload: !!result.payload,
    });

    res.json(response);
  } catch (error) {
    // Error handling is done by global error middleware
    throw error;
  }
}

/**
 * GET /api/llm/status
 * 
 * Get LLM availability and provider information.
 * 
 * Response:
 * {
 *   "available": true,
 *   "provider": {
 *     "type": "groq",
 *     "model": "llama-3.3-70b-versatile"
 *   }
 * }
 */
export async function getLlmStatusHandler(req: Request, res: Response): Promise<void> {
  try {
    const isAvailable = llmClient.isLlmAvailable();
    const providerInfo = llmClient.getProviderInfo();

    logger.info('LLM Controller: Status check', {
      available: isAvailable,
      provider: providerInfo?.type,
    });

    res.json({
      available: isAvailable,
      provider: providerInfo ? {
        type: providerInfo.type,
        model: providerInfo.model,
      } : null,
    });
  } catch (error) {
    throw error;
  }
}

/**
 * POST /api/llm/suggest-path-params
 * 
 * Suggest path parameter values using LLM based on operation context.
 * 
 * Request body:
 * {
 *   "operationPath": "/api/now/table/{tableName}",
 *   "missingParams": ["tableName"],
 *   "context": {
 *     "specTitle": "ServiceNow Table API",
 *     "operationSummary": "Create incident record",
 *     "hints": { "domain": "IT", "locale": "US" }
 *   }
 * }
 * 
 * Response:
 * {
 *   "suggestions": {
 *     "tableName": "incident"
 *   }
 * }
 */
export async function suggestPathParamsHandler(req: Request, res: Response): Promise<void> {
  try {
    const { operationPath, missingParams, context } = req.body;

    // Basic validation
    if (!operationPath || typeof operationPath !== 'string') {
      res.status(400).json({ error: 'operationPath is required and must be a string' });
      return;
    }

    if (!missingParams || !Array.isArray(missingParams) || missingParams.length === 0) {
      res.status(400).json({ error: 'missingParams is required and must be a non-empty array' });
      return;
    }

    logger.info('LLM Controller: Suggest path params request', {
      operationPath,
      missingParams,
      hasContext: !!context,
    });

    // Call LLM client to suggest values
    const suggestions = await llmClient.suggestPathParams(
      operationPath,
      missingParams,
      context
    );

    logger.info('LLM Controller: Path params suggested', { suggestions });

    res.json({ suggestions });
  } catch (error) {
    throw error;
  }
}

/**
 * POST /api/llm/batch-build-payload
 * 
 * Build request payloads for multiple operations in batch.
 * 
 * Request body:
 * {
 *   "specId": "spec-123",
 *   "operationIds": ["updatePet", "addPet", "getPetById"],
 *   "mode": "schema-with-llm",
 *   "hints": {
 *     "locale": "US",
 *     "domain": "petstore"
 *   }
 * }
 * 
 * Response:
 * {
 *   "specId": "spec-123",
 *   "results": [
 *     { "operationId": "updatePet", "success": true, "output": { ... } },
 *     { "operationId": "getPetById", "success": true, "output": { ... } }
 *   ],
 *   "summary": { "total": 3, "succeeded": 3, "failed": 0 }
 * }
 */
export async function batchBuildPayloadHandler(req: Request, res: Response): Promise<void> {
  try {
    const { specId, operationIds, mode, hints } = req.body;

    // Basic validation
    if (!specId || typeof specId !== 'string') {
      res.status(400).json({ error: 'specId is required and must be a string' });
      return;
    }

    if (!operationIds || !Array.isArray(operationIds) || operationIds.length === 0) {
      res.status(400).json({ error: 'operationIds is required and must be a non-empty array' });
      return;
    }

    if (!mode || !['schema-only', 'schema-with-llm'].includes(mode)) {
      res.status(400).json({ error: 'mode must be "schema-only" or "schema-with-llm"' });
      return;
    }

    logger.info('LLM Controller: Batch build payload request', {
      specId,
      operationCount: operationIds.length,
      mode,
    });

    // Execute use case
    const useCase = new BatchGeneratePayloadsUseCase(specRepository, llmClient);
    const result = await useCase.execute({
      specId,
      operationIds,
      mode,
      hints,
    });

    logger.info('LLM Controller: Batch build payload completed', {
      specId,
      succeeded: result.summary.succeeded,
      failed: result.summary.failed,
    });

    res.json(result);
  } catch (error) {
    throw error;
  }
}
