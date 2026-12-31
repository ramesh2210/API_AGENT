import { useEffect } from 'react';
import { useTestGenStore } from '@/lib/stores/testgen.store';
import type { TestGenerationSelection, TestGenerationOptions } from '@/types/testgen.types';

/**
 * Hook for test generation functionality
 */
export function useTestGen() {
    const store = useTestGenStore();

    return {
        // Form state
        selectedSpecId: store.selectedSpecId,
        selection: store.selection,
        options: store.options,

        // Generated code
        generatedCode: store.generatedCode,
        metadata: store.metadata,
        testCases: store.testCases,

        // Loading states
        generating: store.generating,
        error: store.error,

        // Actions
        setSpecId: store.setSpecId,
        setSelection: store.setSelection,
        setOptions: store.setOptions,
        generateTests: store.generateTests,
        clearCode: store.clearCode,
        clearError: store.clearError,
    };
}

/**
 * Hook for payload builder functionality
 */
export function usePayloadBuilder() {
    const store = useTestGenStore();

    return {
        payloadResult: store.payloadResult,
        buildingPayload: store.buildingPayload,
        error: store.error,
        buildPayload: store.buildPayload,
        clearPayload: store.clearPayload,
        clearError: store.clearError,
    };
}
