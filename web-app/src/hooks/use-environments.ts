import { useEffect } from 'react';
import { useEnvironmentStore } from '@/lib/stores/environment.store';

export function useEnvironments(specId: string | undefined) {
    const {
        environments,
        loading,
        error,
        fetchEnvironments,
        createEnvironment,
        updateEnvironment,
        deleteEnvironment
    } = useEnvironmentStore();

    useEffect(() => {
        if (specId) {
            fetchEnvironments(specId);
        }
    }, [specId]);

    return {
        environments,
        loading,
        error,
        createEnvironment,
        updateEnvironment,
        deleteEnvironment,
        refetch: () => specId ? fetchEnvironments(specId) : Promise.resolve(),
    };
}

export function useEnvironment(envId: string | undefined) {
    const { currentEnvironment, loading, error, fetchEnvironment } = useEnvironmentStore();

    useEffect(() => {
        if (envId) {
            fetchEnvironment(envId);
        }
    }, [envId]);

    return {
        environment: currentEnvironment,
        loading,
        error,
    };
}
