import { useEffect } from 'react';
import { useSpecStore } from '@/lib/stores/spec.store';

export function useSpecs() {
    const { specs, loading, error, fetchSpecs, uploadSpec, deleteSpec } = useSpecStore();

    useEffect(() => {
        fetchSpecs();
    }, []);

    return {
        specs,
        loading,
        error,
        uploadSpec,
        deleteSpec,
        refetch: fetchSpecs,
    };
}

export function useSpec(specId: string | undefined) {
    const { currentSpec, currentOperations, loading, error, fetchSpec, fetchOperations } = useSpecStore();

    useEffect(() => {
        if (specId) {
            fetchSpec(specId);
            fetchOperations(specId);
        }
    }, [specId]);

    return {
        spec: currentSpec,
        operations: currentOperations,
        loading,
        error,
    };
}
