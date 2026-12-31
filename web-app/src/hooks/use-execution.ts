import { useEffect, useRef } from 'react';
import { useExecutionStore } from '@/lib/stores/execution.store';
import { executionApi } from '@/lib/api/execution.api';

export function useExecution(runId: string | null) {
    const { currentRun, isPolling, setCurrentRun, setIsPolling } = useExecutionStore();
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (!runId) {
            // Don't clear currentRun when runId is null - the store may have valid data
            // from executeRun that completed but polling hasn't started yet
            return;
        }

        async function poll() {
            try {
                const report = await executionApi.getStatus(runId!);
                setCurrentRun(report);

                // Stop polling if run is complete
                if (report.finishedAt || report.status === 'completed' || report.status === 'failed' || report.status === 'aborted') {
                    setIsPolling(false);
                    if (intervalRef.current) {
                        clearInterval(intervalRef.current);
                        intervalRef.current = null;
                    }
                }
            } catch (error) {
                console.error('Polling error:', error);
            }
        }

        setIsPolling(true);
        poll(); // Initial fetch
        intervalRef.current = setInterval(poll, 2000); // Poll every 2 seconds

        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
            setIsPolling(false);
        };
    }, [runId]);

    return {
        status: currentRun,
        isPolling,
        isRunning: currentRun?.status === 'running' || currentRun?.status === 'pending',
    };
}

export function useWizard() {
    const store = useExecutionStore();

    return {
        step: store.wizard.step,
        specId: store.wizard.specId,
        envName: store.wizard.envName,
        selectedOperations: store.wizard.selectedOperations,
        options: store.wizard.options,
        setStep: store.setStep,
        nextStep: store.nextStep,
        prevStep: store.prevStep,
        setSpecId: store.setSpecId,
        setEnvName: store.setEnvName,
        setSelectedOperations: store.setSelectedOperations,
        toggleOperation: store.toggleOperation,
        setOptions: store.setOptions,
        resetWizard: store.resetWizard,
        resetAll: store.resetAll,
        executeRun: store.executeRun,
        isRunning: store.isRunning,
    };
}
