import { create } from 'zustand';
import { executionApi, type ExecuteRunRequest } from '@/lib/api/execution.api';
import type { RunReport, RunOptions } from '@/types/execution.types';
import { useThemeStore } from './theme.store';
import toast from 'react-hot-toast';

interface WizardState {
    step: number;
    specId: string;
    envName: string;  // Changed from environmentId to envName
    selectedOperations: string[];
    options: RunOptions;
}

interface ExecutionState {
    // Wizard state
    wizard: WizardState;

    // Execution state
    currentRun: RunReport | null;
    recentRuns: RunReport[];
    isRunning: boolean;
    isPolling: boolean;
    error: string | null;

    // Wizard actions
    setStep: (step: number) => void;
    nextStep: () => void;
    prevStep: () => void;
    setSpecId: (specId: string) => void;
    setEnvName: (envName: string) => void;
    setSelectedOperations: (ops: string[]) => void;
    toggleOperation: (opId: string) => void;
    setOptions: (options: Partial<RunOptions>) => void;
    resetWizard: () => void;
    /** Reset wizard + clear the results panel so everything can be chosen again */
    resetAll: () => void;

    // Execution actions
    executeRun: () => Promise<string | null>;
    fetchStatus: (runId: string) => Promise<void>;
    fetchRecentRuns: () => Promise<void>;
    setCurrentRun: (run: RunReport | null) => void;
    setIsPolling: (polling: boolean) => void;
}

/**
 * Keep only overrides for operations that are actually selected and drop
 * empty sections, so exactly what the user sees in the editor is sent.
 */
function cleanOverrides(all: Record<string, any>, selected: string[]): Record<string, any> {
    const out: Record<string, any> = {};
    const isEmpty = (v: any) =>
        v === undefined || v === null || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);
    for (const [opId, ov] of Object.entries(all || {})) {
        if (!selected.includes(opId) || !ov || typeof ov !== 'object') continue;
        const entry: Record<string, any> = {};
        for (const [k, v] of Object.entries(ov)) {
            if (k === 'body' ? v !== undefined && v !== null : !isEmpty(v)) entry[k] = v;
        }
        if (Object.keys(entry).length > 0) out[opId] = entry;
    }
    return out;
}

const initialWizard: WizardState = {
    step: 1,
    specId: '',
    envName: '',
    selectedOperations: [],
    options: {
        timeout: 30,
        retryCount: 0,
        includeNegativeTests: false,
        includeAuthTests: false,
        includeBoundaryTests: false,
    },
};

export const useExecutionStore = create<ExecutionState>((set, get) => ({
    wizard: {
        ...initialWizard,
        options: {
            ...initialWizard.options,
            timeout: useThemeStore.getState().defaultTimeout
        }
    },
    currentRun: null,
    recentRuns: [],
    isRunning: false,
    isPolling: false,
    error: null,

    // Wizard actions
    setStep: (step) => set((state) => ({ wizard: { ...state.wizard, step } })),
    nextStep: () => set((state) => ({ wizard: { ...state.wizard, step: Math.min(state.wizard.step + 1, 5) } })),
    prevStep: () => set((state) => ({ wizard: { ...state.wizard, step: Math.max(state.wizard.step - 1, 1) } })),
    setSpecId: (specId) => set((state) => ({ wizard: { ...state.wizard, specId, envName: '', selectedOperations: [] } })),
    setEnvName: (envName) => set((state) => ({ wizard: { ...state.wizard, envName } })),
    setSelectedOperations: (selectedOperations) => set((state) => ({ wizard: { ...state.wizard, selectedOperations } })),
    toggleOperation: (opId) => set((state) => {
        const ops = state.wizard.selectedOperations;
        const newOps = ops.includes(opId) ? ops.filter(id => id !== opId) : [...ops, opId];
        return { wizard: { ...state.wizard, selectedOperations: newOps } };
    }),
    setOptions: (options) => set((state) => ({
        wizard: { ...state.wizard, options: { ...state.wizard.options, ...options } }
    })),
    resetWizard: () => {
        const { defaultTimeout } = useThemeStore.getState();
        set({
            wizard: {
                ...initialWizard,
                options: { ...initialWizard.options, timeout: defaultTimeout }
            }
        });
    },

    resetAll: () => {
        const { defaultTimeout } = useThemeStore.getState();
        set({
            wizard: {
                ...initialWizard,
                options: { ...initialWizard.options, timeout: defaultTimeout },
            },
            currentRun: null,
            isRunning: false,
            isPolling: false,
            error: null,
        });
    },

    // Execution actions
    executeRun: async () => {
        const { wizard } = get();
        set({ isRunning: true, error: null });

        try {
            // Convert to backend format
            const request: ExecuteRunRequest = {
                specId: wizard.specId,
                envName: wizard.envName,
                selection: {
                    mode: 'single',
                    operationIds: wizard.selectedOperations,
                },
                options: {
                    includeNegativeTests: !!wizard.options.includeNegativeTests,
                    includeAuthTests: !!wizard.options.includeAuthTests,
                    timeoutMs: (wizard.options.timeout || 30) * 1000,
                    retries: wizard.options.retryCount || 0,
                },
            };

            // Prepare operationOverrides according to user intent.
            // If the user checked `applyOverridesToSelected` and provided a
            // generic overrides object (i.e. keys do not match selected
            // operationIds), apply the same overrides to each selected opId.
            if (wizard.options.operationOverrides) {
                const provided = cleanOverrides(
                    wizard.options.operationOverrides as Record<string, any>,
                    wizard.selectedOperations
                );
                const shouldApplyToSelected = !!wizard.options.applyOverridesToSelected;

                // detect whether provided object already looks like { opId: {...} }
                const providedKeys = Object.keys(provided);
                const intersects = providedKeys.some(k => wizard.selectedOperations.includes(k));

                if (shouldApplyToSelected && !intersects) {
                    // Treat `provided` as a generic override and expand
                    const expanded: Record<string, any> = {};
                    for (const opId of wizard.selectedOperations) {
                        expanded[opId] = provided;
                    }
                    request.operationOverrides = expanded;
                    console.log('[Execute] Expanded overrides to all selected ops:', expanded);
                } else {
                    request.operationOverrides = provided;
                    console.log('[Execute] Using provided overrides as-is:', provided);
                }
                console.log('[Execute] Final request payload:', JSON.stringify(request, null, 2));
            }

            const result = await executionApi.executeRun(request);
            set({ currentRun: result, isRunning: false });
            toast.success('Test execution started!');
            return result.runId;
        } catch (error: any) {
            const errorMsg = error?.response?.data?.error?.message || error?.response?.data?.error || error?.message || 'Execution failed';
            set({ error: errorMsg, isRunning: false });
            toast.error(`Execution failed: ${errorMsg}`);
            return null;
        }
    },

    fetchStatus: async (runId) => {
        try {
            const report = await executionApi.getStatus(runId);
            set({ currentRun: report });
        } catch (error: any) {
            console.error('Failed to fetch status:', error);
        }
    },

    fetchRecentRuns: async () => {
        try {
            const runs = await executionApi.listRuns(5);
            set({ recentRuns: runs });
        } catch (error: any) {
            console.error('Failed to fetch recent runs:', error);
        }
    },

    setCurrentRun: (run) => set({ currentRun: run }),
    setIsPolling: (isPolling) => set({ isPolling }),
}));

export default useExecutionStore;

