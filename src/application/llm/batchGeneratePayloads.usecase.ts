/**
 * Batch Generate Payloads Use Case
 * 
 * Iterates through multiple operations and generates payloads for each,
 * reusing the existing BuildPayloadFromSchemaUseCase logic.
 */

import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { PayloadBuilderLlmClient } from '../../infrastructure/llm/PayloadBuilderLlmClient';
import {
    BuildPayloadFromSchemaUseCase,
    BuildPayloadOutput,
    PayloadMode,
    BuildPayloadHints
} from './buildPayloadFromSchema.usecase';
import logger from '../../infrastructure/logging/Logger';

export interface BatchGeneratePayloadsInput {
    specId: string;
    operationIds: string[];
    mode: PayloadMode;
    hints?: BuildPayloadHints;
}

export interface BatchPayloadResult {
    operationId: string;
    success: boolean;
    output?: BuildPayloadOutput;
    error?: string;
}

export interface BatchGeneratePayloadsOutput {
    specId: string;
    results: BatchPayloadResult[];
    summary: {
        total: number;
        succeeded: number;
        failed: number;
    };
}

/**
 * Use Case: Generate payloads for multiple operations in batch.
 * 
 * This is useful when a user selects multiple operations in the UI
 * and wants to generate payloads for all of them at once.
 */
export class BatchGeneratePayloadsUseCase {
    private singlePayloadUseCase: BuildPayloadFromSchemaUseCase;

    constructor(
        specRepository: SpecRepository,
        llmClient: PayloadBuilderLlmClient
    ) {
        this.singlePayloadUseCase = new BuildPayloadFromSchemaUseCase(specRepository, llmClient);
    }

    async execute(input: BatchGeneratePayloadsInput): Promise<BatchGeneratePayloadsOutput> {
        const { specId, operationIds, mode, hints } = input;

        logger.info('BatchGeneratePayloads: Starting', {
            specId,
            operationCount: operationIds.length,
            mode
        });

        const results: BatchPayloadResult[] = [];
        let succeeded = 0;
        let failed = 0;

        // Process each operation sequentially to avoid overwhelming the LLM
        for (const operationId of operationIds) {
            try {
                logger.debug('BatchGeneratePayloads: Processing operation', { operationId });

                const output = await this.singlePayloadUseCase.execute({
                    specId,
                    operationId,
                    mode,
                    hints,
                });

                results.push({
                    operationId,
                    success: true,
                    output,
                });
                succeeded++;
            } catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                logger.warn('BatchGeneratePayloads: Failed for operation', {
                    operationId,
                    error: errorMessage
                });

                results.push({
                    operationId,
                    success: false,
                    error: errorMessage,
                });
                failed++;
            }
        }

        logger.info('BatchGeneratePayloads: Completed', {
            specId,
            succeeded,
            failed,
            total: operationIds.length
        });

        return {
            specId,
            results,
            summary: {
                total: operationIds.length,
                succeeded,
                failed,
            },
        };
    }
}

export default BatchGeneratePayloadsUseCase;
