import { create } from 'zustand';
import { testgenApi } from '@/lib/api/testgen.api';
import { llmApi } from '@/lib/api/llm.api';
import type {
    TestGenerationSelection,
    TestGenerationOptions,
    GeneratedTestSuite,
    BuildPayloadRequest,
    BuildPayloadResponse,
} from '@/types/testgen.types';

interface TestGenState {
    // Form state
    selectedSpecId: string;
    selection: TestGenerationSelection;
    options: TestGenerationOptions;

    // Generated code state
    generatedCode: string;
    metadata: GeneratedTestSuite['metadata'] | null;
    testCases: any[];

    // Payload builder state
    payloadResult: BuildPayloadResponse | null;

    // Loading states
    generating: boolean;
    buildingPayload: boolean;
    error: string | null;

    // Actions
    setSpecId: (specId: string) => void;
    setSelection: (selection: TestGenerationSelection) => void;
    setOptions: (options: TestGenerationOptions) => void;
    generateTests: () => Promise<void>;
    buildPayload: (request: BuildPayloadRequest) => Promise<BuildPayloadResponse | null>;
    clearCode: () => void;
    clearPayload: () => void;
    clearError: () => void;
}

export const useTestGenStore = create<TestGenState>((set, get) => ({
    // Initial form state
    selectedSpecId: '',
    selection: { mode: 'full' },
    options: {
        includeNegativeTests: true,
        includeAuthTests: false,
        includeBoundaryTests: false,
        includeValidationTests: true,
        framework: 'jest',
    },

    // Initial generated state
    generatedCode: '',
    metadata: null,
    testCases: [],

    // Payload state
    payloadResult: null,

    // Loading states
    generating: false,
    buildingPayload: false,
    error: null,

    setSpecId: (specId) => set({ selectedSpecId: specId }),

    setSelection: (selection) => set({ selection }),

    setOptions: (options) => set({ options }),

    generateTests: async () => {
        const { selectedSpecId, selection, options } = get();

        if (!selectedSpecId) {
            set({ error: 'Please select a spec' });
            return;
        }

        set({ generating: true, error: null });

        try {
            const result = await testgenApi.generateTests({
                specId: selectedSpecId,
                selection,
                options,
            });

            set({
                generatedCode: result.code,
                metadata: result.metadata,
                testCases: result.testCases,
                generating: false,
            });
        } catch (err: any) {
            set({
                error: err.message || 'Failed to generate tests',
                generating: false,
            });
        }
    },

    buildPayload: async (request) => {
        set({ buildingPayload: true, error: null });

        try {
            const result = await llmApi.buildPayload(request);
            set({ payloadResult: result, buildingPayload: false });
            return result;
        } catch (err: any) {
            set({
                error: err.message || 'Failed to build payload',
                buildingPayload: false,
            });
            return null;
        }
    },

    clearCode: () => set({
        generatedCode: '',
        metadata: null,
        testCases: [],
    }),

    clearPayload: () => set({ payloadResult: null }),

    clearError: () => set({ error: null }),
}));
