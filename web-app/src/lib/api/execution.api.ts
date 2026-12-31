import apiClient from './client';
import type { RunReport } from '@/types/execution.types';

export interface OperationSelection {
    mode: 'single' | 'tag' | 'full';
    operationIds?: string[];
    tags?: string[];
}

export interface ExecuteRunRequest {
    specId: string;
    envName: string;
    selection: OperationSelection;
    operationOverrides?: Record<string, any>;
    options?: {
        includeNegativeTests?: boolean;
        includeAuthTests?: boolean;
        timeoutMs?: number;
        retries?: number;
    };
}

export const executionApi = {
    // Create and execute a test plan
    async createPlan(data: ExecuteRunRequest): Promise<{ runId: string }> {
        const response = await apiClient.post('/execution/plan', data);
        return response.data;
    },

    // Execute a run (by runId or with plan data)
    async executeRun(data: { runId: string } | ExecuteRunRequest): Promise<RunReport> {
        const response = await apiClient.post('/execution/run', data);
        return response.data;
    },

    // Get run status (silent mode to avoid toast spam during polling)
    async getStatus(runId: string): Promise<RunReport> {
        const response = await apiClient.get(`/execution/status/${runId}`, { silent: true });
        return response.data;
    },

    // Retry failed tests
    async retryFailed(runId: string): Promise<RunReport> {
        const response = await apiClient.post('/execution/retry-failed', { runId });
        return response.data;
    },

    // List recent runs
    async listRuns(limit?: number): Promise<RunReport[]> {
        const response = await apiClient.get('/execution/runs', { params: { limit } });
        return response.data.runs || response.data;
    },

    // Check for pending parameter requests
    async checkPendingParams(runId: string): Promise<{ 
        pending: boolean; 
        request?: {
            runId: string;
            type: string;
            timestamp: string;
            data: {
                operationId: string;
                operationPath: string;
                operationSummary?: string;
                missingParams: Array<{
                    name: string;
                    description?: string;
                    llmSuggestion?: string;
                    required: boolean;
                }>;
                testCaseId: string;
            };
        };
    }> {
        const response = await apiClient.get(`/execution/params/pending/${runId}`, { silent: true });
        return response.data;
    },

    // Provide parameters for paused execution
    async provideParams(payload: {
        runId: string;
        testCaseId: string;
        pathParams: Record<string, string>;
    }): Promise<void> {
        await apiClient.post('/execution/params/provide', payload);
    },

    // Cancel parameter request
    async cancelParamsRequest(runId: string, testCaseId: string): Promise<void> {
        await apiClient.post('/execution/params/cancel', { runId, testCaseId });
    },
};

export default executionApi;
