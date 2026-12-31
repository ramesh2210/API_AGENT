import { create } from 'zustand';
import { specApi } from '@/lib/api/spec.api';
import type { SpecSummary, NormalizedSpec, SpecSource, Operation } from '@/types/spec.types';
import toast from 'react-hot-toast';

interface SpecState {
    specs: SpecSummary[];
    currentSpec: NormalizedSpec | null;
    currentOperations: Operation[];
    loading: boolean;
    error: string | null;

    // Actions
    fetchSpecs: () => Promise<void>;
    fetchSpec: (specId: string) => Promise<void>;
    fetchOperations: (specId: string) => Promise<void>;
    uploadSpec: (source: SpecSource) => Promise<SpecSummary | null>;
    deleteSpec: (specId: string) => Promise<boolean>;
    renameSpec: (specId: string, title: string) => Promise<boolean>;
    setCurrentSpec: (spec: NormalizedSpec | null) => void;
    clearError: () => void;
}

export const useSpecStore = create<SpecState>((set, get) => ({
    specs: [],
    currentSpec: null,
    currentOperations: [],
    loading: false,
    error: null,

    fetchSpecs: async () => {
        const { specs, loading } = get();
        // Skip if already loading or if we already have data
        if (loading || specs.length > 0) return;

        set({ loading: true, error: null });
        try {
            const specs = await specApi.listSpecs();
            set({ specs, loading: false });
        } catch (error: any) {
            set({ error: error.message, loading: false });
        }
    },

    fetchSpec: async (specId: string) => {
        set({ loading: true, error: null });
        try {
            const spec = await specApi.getSpec(specId);
            set({ currentSpec: spec, loading: false });
        } catch (error: any) {
            set({ error: error.message, loading: false });
        }
    },

    fetchOperations: async (specId: string) => {
        try {
            const operations = await specApi.getOperations(specId);
            set({ currentOperations: operations });
        } catch (error: any) {
            console.error('Failed to fetch operations:', error);
        }
    },

    uploadSpec: async (source: SpecSource) => {
        set({ loading: true, error: null });
        try {
            const result = await specApi.importSpec(source);
            const newSpec: SpecSummary = {
                specId: result.specId,
                title: result.title,
                version: result.version,
                operationCount: result.operationCount,
            };
            set((state) => ({
                specs: [newSpec, ...state.specs],
                loading: false,
            }));
            toast.success(`Spec "${result.title}" imported successfully!`);
            return newSpec;
        } catch (error: any) {
            set({ error: error.message, loading: false });
            return null;
        }
    },

    renameSpec: async (specId: string, title: string) => {
        try {
            const result = await specApi.renameSpec(specId, title);
            set((state) => ({
                specs: state.specs.map((s) => (s.specId === specId ? { ...s, title: result.title } : s)),
                currentSpec:
                    state.currentSpec && (state.currentSpec as any).id === specId
                        ? { ...state.currentSpec, title: result.title }
                        : state.currentSpec,
            }));
            toast.success(
                result.title === title.trim()
                    ? 'Spec renamed'
                    : `Renamed to "${result.title}" (that name was already taken)`
            );
            return true;
        } catch (error: any) {
            toast.error(error?.response?.data?.error || error.message || 'Rename failed');
            return false;
        }
    },

    deleteSpec: async (specId: string) => {
        set({ loading: true, error: null });
        try {
            await specApi.deleteSpec(specId);
            set((state) => ({
                specs: state.specs.filter((s) => s.specId !== specId),
                loading: false,
            }));
            toast.success('Spec deleted successfully');
            return true;
        } catch (error: any) {
            set({ error: error.message, loading: false });
            return false;
        }
    },

    setCurrentSpec: (spec) => set({ currentSpec: spec }),
    clearError: () => set({ error: null }),
}));

export default useSpecStore;
