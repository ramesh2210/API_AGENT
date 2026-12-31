import { create } from 'zustand';
import type { ChainStep, ChainRunResult } from '@/lib/api/chain.api';

export interface PlanNote {
    autoPicked: boolean;
    pickReason?: string;
    pickSource?: 'ai' | 'heuristic';
    applied: string[];
}

interface ChainState {
    specId: string;
    envName: string;
    selectedOps: string[];
    steps: ChainStep[];
    planSource: 'heuristic' | 'ai' | 'manual' | null;
    warnings: string[];
    goal: string;
    stopOnFailure: boolean;
    timeoutSec: number;
    /** Step ids whose JSON editors hold invalid JSON */
    invalidSteps: string[];
    result: ChainRunResult | null;
    /** How the current chain was built (auto-pick reason, fixes applied) */
    planNote: PlanNote | null;

    setPlanNote: (n: PlanNote | null) => void;
    setSpecId: (specId: string) => void;
    setEnvName: (envName: string) => void;
    toggleOp: (opId: string) => void;
    setSelectedOps: (ops: string[]) => void;
    setSteps: (steps: ChainStep[], source?: ChainState['planSource'], warnings?: string[]) => void;
    appendSteps: (steps: ChainStep[]) => void;
    updateStep: (id: string, patch: Partial<ChainStep>) => void;
    moveStep: (id: string, delta: number) => void;
    removeStep: (id: string) => void;
    duplicateStep: (id: string) => void;
    setGoal: (goal: string) => void;
    setStopOnFailure: (v: boolean) => void;
    setTimeoutSec: (v: number) => void;
    setStepValid: (id: string, valid: boolean) => void;
    setResult: (r: ChainRunResult | null) => void;
    reset: () => void;
}

const initial = {
    specId: '',
    envName: '',
    selectedOps: [] as string[],
    steps: [] as ChainStep[],
    planSource: null as ChainState['planSource'],
    warnings: [] as string[],
    goal: '',
    stopOnFailure: true,
    timeoutSec: 30,
    invalidSteps: [] as string[],
    result: null as ChainRunResult | null,
    planNote: null as PlanNote | null,
};

export const newStepId = () => `step_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export const useChainStore = create<ChainState>((set) => ({
    ...initial,

    setPlanNote: (planNote) => set({ planNote }),
    setSpecId: (specId) => set({ ...initial, specId }),
    setEnvName: (envName) => set({ envName }),
    toggleOp: (opId) =>
        set((s) => ({
            selectedOps: s.selectedOps.includes(opId) ? s.selectedOps.filter((o) => o !== opId) : [...s.selectedOps, opId],
        })),
    setSelectedOps: (selectedOps) => set({ selectedOps }),
    setSteps: (steps, source = 'manual', warnings = []) =>
        set({ steps, planSource: source, warnings, invalidSteps: [], result: null }),
    appendSteps: (steps) =>
        set((s) => ({ steps: [...s.steps, ...steps], planSource: s.steps.length ? s.planSource : 'manual' })),
    updateStep: (id, patch) => set((s) => ({ steps: s.steps.map((st) => (st.id === id ? { ...st, ...patch } : st)) })),
    moveStep: (id, delta) =>
        set((s) => {
            const i = s.steps.findIndex((st) => st.id === id);
            const j = i + delta;
            if (i < 0 || j < 0 || j >= s.steps.length) return {};
            const steps = [...s.steps];
            [steps[i], steps[j]] = [steps[j], steps[i]];
            return { steps };
        }),
    removeStep: (id) =>
        set((s) => ({
            steps: s.steps.filter((st) => st.id !== id),
            invalidSteps: s.invalidSteps.filter((x) => x !== id),
        })),
    duplicateStep: (id) =>
        set((s) => {
            const i = s.steps.findIndex((st) => st.id === id);
            if (i < 0) return {};
            const copy: ChainStep = { ...JSON.parse(JSON.stringify(s.steps[i])), id: newStepId(), extract: [] };
            const steps = [...s.steps];
            steps.splice(i + 1, 0, copy);
            return { steps };
        }),
    setGoal: (goal) => set({ goal }),
    setStopOnFailure: (stopOnFailure) => set({ stopOnFailure }),
    setTimeoutSec: (timeoutSec) => set({ timeoutSec }),
    setStepValid: (id, valid) =>
        set((s) => {
            const has = s.invalidSteps.includes(id);
            if (valid && has) return { invalidSteps: s.invalidSteps.filter((x) => x !== id) };
            if (!valid && !has) return { invalidSteps: [...s.invalidSteps, id] };
            return {};
        }),
    setResult: (result) => set({ result }),
    reset: () => set({ ...initial }),
}));

export default useChainStore;
