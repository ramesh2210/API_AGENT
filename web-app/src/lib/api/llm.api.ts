import apiClient from './client';
import type {
    BuildPayloadRequest,
    BuildPayloadResponse,
    BatchGeneratePayloadsRequest,
    BatchGeneratePayloadsResponse
} from '@/types/testgen.types';

export interface LlmStatusResponse {
    available: boolean;
    provider: {
        type: string;
        model: string;
    } | null;
}

export const llmApi = {
    /**
     * Build request payload from schema with optional LLM assistance
     * Supports two modes:
     * - 'schema-only': Build purely from schema examples/defaults/placeholders
     * - 'schema-with-llm': Use LLM to enrich missing required fields
     */
    async buildPayload(request: BuildPayloadRequest): Promise<BuildPayloadResponse> {
        const response = await apiClient.post('/llm/build-payload', request);
        return response.data;
    },

    /**
     * Build request payloads for multiple operations in batch
     * Useful when user selects multiple operations and wants payloads for all
     */
    async batchGeneratePayloads(request: BatchGeneratePayloadsRequest): Promise<BatchGeneratePayloadsResponse> {
        const response = await apiClient.post('/llm/batch-build-payload', request);
        return response.data;
    },

    /**
     * Get LLM availability and provider information
     */
    async getStatus(): Promise<LlmStatusResponse> {
        const response = await apiClient.get('/llm/status');
        return response.data;
    },
};

export default llmApi;

