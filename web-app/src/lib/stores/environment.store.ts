import { create } from 'zustand';
import { environmentApi } from '@/lib/api/environment.api';
import type {
    EnvironmentConfig,
    CreateEnvironmentInput,
    UpdateEnvironmentInput
} from '@/types/environment.types';
import toast from 'react-hot-toast';

interface EnvironmentState {
    environments: EnvironmentConfig[];
    currentEnvironment: EnvironmentConfig | null;
    loading: boolean;
    error: string | null;

    // Actions
    fetchEnvironments: (specId: string) => Promise<void>;
    fetchEnvironment: (envId: string) => Promise<void>;
    createEnvironment: (data: CreateEnvironmentInput) => Promise<EnvironmentConfig | null>;
    updateEnvironment: (envId: string, data: UpdateEnvironmentInput) => Promise<boolean>;
    deleteEnvironment: (envId: string) => Promise<boolean>;
    setCurrentEnvironment: (env: EnvironmentConfig | null) => void;
    clearError: () => void;
}

export const useEnvironmentStore = create<EnvironmentState>((set, get) => ({
    environments: [],
    currentEnvironment: null,
    loading: false,
    error: null,

    fetchEnvironments: async (specId: string) => {
        set({ loading: true, error: null });
        try {
            const environments = await environmentApi.listBySpec(specId);
            set({ environments, loading: false });
        } catch (error: any) {
            set({ error: error.message, loading: false });
        }
    },

    fetchEnvironment: async (envId: string) => {
        set({ loading: true, error: null });
        try {
            const env = await environmentApi.getEnvironment(envId);
            set({ currentEnvironment: env, loading: false });
        } catch (error: any) {
            set({ error: error.message, loading: false });
        }
    },

    createEnvironment: async (data: CreateEnvironmentInput) => {
        set({ loading: true, error: null });
        try {
            const newEnv = await environmentApi.createEnvironment(data);
            set((state) => ({
                environments: [newEnv, ...state.environments],
                loading: false,
            }));
            toast.success(`Environment "${newEnv.name}" created successfully!`);
            return newEnv;
        } catch (error: any) {
            set({ error: error.message, loading: false });
            return null;
        }
    },

    updateEnvironment: async (envId: string, data: UpdateEnvironmentInput) => {
        set({ loading: true, error: null });
        try {
            const updated = await environmentApi.updateEnvironment(envId, data);
            set((state) => ({
                environments: state.environments.map((e) =>
                    e.id === envId ? updated : e
                ),
                currentEnvironment: state.currentEnvironment?.id === envId ? updated : state.currentEnvironment,
                loading: false,
            }));
            toast.success('Environment updated successfully!');
            return true;
        } catch (error: any) {
            set({ error: error.message, loading: false });
            return false;
        }
    },

    deleteEnvironment: async (envId: string) => {
        set({ loading: true, error: null });
        try {
            await environmentApi.deleteEnvironment(envId);
            set((state) => ({
                environments: state.environments.filter((e) => e.id !== envId),
                loading: false,
            }));
            toast.success('Environment deleted successfully');
            return true;
        } catch (error: any) {
            set({ error: error.message, loading: false });
            return false;
        }
    },

    setCurrentEnvironment: (env) => set({ currentEnvironment: env }),
    clearError: () => set({ error: null }),
}));

export default useEnvironmentStore;
