import apiClient from './client';
import type {
    EnvironmentConfig,
    CreateEnvironmentInput,
    UpdateEnvironmentInput
} from '@/types/environment.types';

export const environmentApi = {
    // Create environment
    async createEnvironment(data: CreateEnvironmentInput): Promise<EnvironmentConfig> {
        const response = await apiClient.post('/environment', data);
        return response.data;
    },

    // List environments by spec
    async listBySpec(specId: string): Promise<EnvironmentConfig[]> {
        const response = await apiClient.get(`/spec/${specId}/environments`);
        return response.data.environments || response.data;
    },

    // Get environment details
    async getEnvironment(envId: string): Promise<EnvironmentConfig> {
        const response = await apiClient.get(`/environment/${envId}`);
        return response.data;
    },

    // Update environment
    async updateEnvironment(envId: string, data: UpdateEnvironmentInput): Promise<EnvironmentConfig> {
        const response = await apiClient.put(`/environment/${envId}`, data);
        return response.data;
    },

    // Delete environment
    async deleteEnvironment(envId: string): Promise<void> {
        await apiClient.delete(`/environment/${envId}`);
    },
};

export default environmentApi;
