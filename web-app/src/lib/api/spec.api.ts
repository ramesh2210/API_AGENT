import apiClient from './client';
import type { SpecSummary, NormalizedSpec, SpecSource, ImportSpecResponse, Operation } from '@/types/spec.types';

export const specApi = {
    // List all specs
    async listSpecs(): Promise<SpecSummary[]> {
        const response = await apiClient.get('/spec');
        return response.data;
    },

    // Import spec from URL or file content
    async importSpec(source: SpecSource): Promise<ImportSpecResponse> {
        const response = await apiClient.post('/spec/import', { source });
        return response.data;
    },

    // Get spec details
    async getSpec(specId: string): Promise<NormalizedSpec> {
        const response = await apiClient.get(`/spec/${specId}`);
        return response.data;
    },

    // Get operations for a spec
    async getOperations(specId: string): Promise<Operation[]> {
        const response = await apiClient.get(`/spec/${specId}/operations`);
        return response.data.operations;
    },

    // Get tags for a spec
    async getTags(specId: string): Promise<string[]> {
        const response = await apiClient.get(`/spec/${specId}/tags`);
        // Backend returns tag summaries ({ name, operationCount, operations }); normalise to names
        return (response.data.tags || [])
            .map((t: any) => (typeof t === 'string' ? t : t?.name))
            .filter((t: any): t is string => typeof t === 'string' && t.length > 0);
    },

    // Rename a spec (server keeps names unique)
    async renameSpec(specId: string, title: string): Promise<{ specId: string; title: string }> {
        const response = await apiClient.patch(`/spec/${specId}`, { title });
        return response.data;
    },

    // Delete a spec
    async deleteSpec(specId: string): Promise<void> {
        await apiClient.delete(`/spec/${specId}`);
    },
};

export default specApi;
