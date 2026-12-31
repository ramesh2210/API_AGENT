import { useState, Component, ReactNode } from 'react';
import TestPlanWizard from '@/components/features/execution/TestPlanWizard';
import ExecutionPanel from '@/components/features/execution/ExecutionPanel';
import { useExecution } from '@/hooks/use-execution';
import { useExecutionStore } from '@/lib/stores/execution.store';
import { AlertCircle, RotateCcw } from 'lucide-react';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import toast from 'react-hot-toast';

// Error Boundary Component
interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

class ExecutionErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
    constructor(props: { children: ReactNode }) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
                    <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-red-900">Something went wrong</h3>
                    <p className="text-sm text-red-600 mt-2">{this.state.error?.message}</p>
                    <button
                        onClick={() => this.setState({ hasError: false, error: null })}
                        className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                    >
                        Try Again
                    </button>
                </div>
            );
        }
        return this.props.children;
    }
}

function ExecutionContent() {
    const [activeRunId, setActiveRunId] = useState<string | null>(null);
    const { status, isPolling } = useExecution(activeRunId);

    // Also get currentRun directly from the store to show results immediately
    // after executeRun completes (before polling starts with activeRunId)
    const storeCurrentRun = useExecutionStore((state) => state.currentRun);
    const storeIsRunning = useExecutionStore((state) => state.isRunning);

    // Use storeCurrentRun when we don't have polling status yet
    // This ensures results are visible immediately after executeRun returns
    const displayRun = status || storeCurrentRun;
    const isCurrentlyPolling = isPolling || storeIsRunning;

    const handleRunStarted = (runId: string) => {
        setActiveRunId(runId);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Left: Wizard (3/5 on desktop) */}
            <div className="lg:col-span-3">
                <TestPlanWizard onRunStarted={handleRunStarted} />
            </div>

            {/* Right: Execution Panel (2/5 on desktop) */}
            <div className="lg:col-span-2">
                <ExecutionPanel run={displayRun} isPolling={isCurrentlyPolling} />
            </div>
        </div>
    );
}

export default function ExecutionPage() {
    const resetAll = useExecutionStore((state) => state.resetAll);
    const isRunning = useExecutionStore((state) => state.isRunning);
    const hasSomething = useExecutionStore(
        (state) => !!state.wizard.specId || state.wizard.step > 1 || !!state.currentRun
    );
    const [confirmOpen, setConfirmOpen] = useState(false);
    // Changing the key remounts the content, which also stops any result polling
    const [resetKey, setResetKey] = useState(0);

    const doReset = () => {
        resetAll();
        setResetKey((k) => k + 1);
        setConfirmOpen(false);
        toast.success('Reset – start again from step 1');
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">Execute Tests</h2>
                    <p className="text-slate-500">Configure and run API tests with real-time tracking</p>
                </div>
                <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    disabled={isRunning || !hasSomething}
                    title={isRunning ? 'Wait for the current run to finish' : 'Clear all selections, data and results'}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <RotateCcw className="h-4 w-4" />
                    Reset
                </button>
            </div>

            {/* Content with Error Boundary */}
            <ExecutionErrorBoundary>
                <ExecutionContent key={resetKey} />
            </ExecutionErrorBoundary>

            <ConfirmDialog
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                onConfirm={doReset}
                title="Reset everything?"
                message="This clears the selected spec, environment, operations, all generated or edited request data, options and the results panel. Past runs stay available in Reports."
                confirmText="Reset"
                variant="warning"
            />
        </div>
    );
}

