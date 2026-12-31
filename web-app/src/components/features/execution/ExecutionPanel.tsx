import { Clock, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { RunReport } from '@/types/execution.types';
import LiveLogViewer from './LiveLogViewer';
import TestResultCard from './TestResultCard';
import PathParamsInputModal from './PathParamsInputModal';
import { executionApi } from '@/lib/api/execution.api';

interface ExecutionPanelProps {
    run: RunReport | null;
    isPolling: boolean;
}

export default function ExecutionPanel({ run, isPolling }: ExecutionPanelProps) {
    const [showParamsModal, setShowParamsModal] = useState(false);
    const [pendingRequest, setPendingRequest] = useState<any>(null);

    // Poll for pending parameter requests when run is active
    useEffect(() => {
        if (!run || (run.status !== 'running' && run.status !== 'pending')) {
            return;
        }

        const checkParams = async () => {
            try {
                const result = await executionApi.checkPendingParams(run.runId);
                if (result.pending && result.request) {
                    setPendingRequest(result.request);
                    setShowParamsModal(true);
                }
            } catch (error) {
                console.error('Failed to check pending params:', error);
            }
        };

        // Check immediately and then every 2 seconds
        checkParams();
        const interval = setInterval(checkParams, 2000);

        return () => clearInterval(interval);
    }, [run?.runId, run?.status]);

    const handleParamsConfirm = async (values: Record<string, string>) => {
        if (!pendingRequest) return;

        try {
            await executionApi.provideParams({
                runId: pendingRequest.runId,
                testCaseId: pendingRequest.data.testCaseId,
                pathParams: values,
            });
            setShowParamsModal(false);
            setPendingRequest(null);
        } catch (error) {
            console.error('Failed to provide params:', error);
        }
    };

    const handleParamsCancel = async () => {
        if (!pendingRequest) return;

        try {
            await executionApi.cancelParamsRequest(
                pendingRequest.runId,
                pendingRequest.data.testCaseId
            );
            setShowParamsModal(false);
            setPendingRequest(null);
        } catch (error) {
            console.error('Failed to cancel params request:', error);
        }
    };

    if (!run) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Clock className="h-8 w-8 text-slate-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-900">No Active Run</h3>
                <p className="text-slate-500 mt-2">Use the wizard to configure and execute tests</p>
            </div>
        );
    }

    // Handle both field naming conventions (backend uses total/passed/failed/errors)
    const total = (run as any).total ?? run.totalTests ?? 0;
    const passed = (run as any).passed ?? run.passedTests ?? 0;
    const failed = (run as any).failed ?? run.failedTests ?? 0;
    const errors = (run as any).errors ?? run.errorTests ?? 0;
    const status = run.status || 'pending';
    const runId = run.runId || 'unknown';
    const startedAt = run.startedAt || (run as any).createdAt;

    const isRunning = status === 'running' || status === 'pending';
    const progress = total > 0 ? Math.round((passed + failed + errors) / total * 100) : 0;

    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200">
                <div className="flex items-center justify-between">
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-slate-900">
                                Run: {runId.length > 12 ? `${runId.slice(0, 12)}...` : runId}
                            </h3>
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${status === 'completed' ? 'bg-green-100 text-green-700' :
                                status === 'failed' ? 'bg-red-100 text-red-700' :
                                    status === 'running' ? 'bg-blue-100 text-blue-700' :
                                        'bg-slate-100 text-slate-600'
                                }`}>
                                {status}
                            </span>
                        </div>
                        {startedAt && (
                            <p className="text-xs text-slate-500 mt-1">
                                Started: {new Date(startedAt).toLocaleTimeString()}
                                {run.finishedAt && ` • Duration: ${Math.round((new Date(run.finishedAt).getTime() - new Date(startedAt).getTime()) / 1000)}s`}
                            </p>
                        )}
                    </div>
                    {isRunning && <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />}
                </div>

                {/* Progress Bar */}
                {isRunning && (
                    <div className="mt-3">
                        <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-blue-600 transition-all duration-300"
                                style={{ width: `${progress}%` }}
                            />
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{progress}% complete</p>
                    </div>
                )}
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-4 gap-4 p-4 bg-slate-50 border-b border-slate-200">
                <div className="text-center">
                    <p className="text-2xl font-bold text-slate-900">{total}</p>
                    <p className="text-xs text-slate-500">Total</p>
                </div>
                <div className="text-center">
                    <p className="text-2xl font-bold text-green-600">{passed}</p>
                    <p className="text-xs text-slate-500">Passed</p>
                </div>
                <div className="text-center">
                    <p className="text-2xl font-bold text-red-600">{failed}</p>
                    <p className="text-xs text-slate-500">Failed</p>
                </div>
                <div className="text-center">
                    <p className="text-2xl font-bold text-amber-600">{errors}</p>
                    <p className="text-xs text-slate-500">Errors</p>
                </div>
            </div>

            {/* Live Logs */}
            <div className="p-4">
                <h4 className="text-sm font-medium text-slate-900 mb-2">Execution Logs</h4>
                <LiveLogViewer logs={run.logs || []} isRunning={isRunning} />
            </div>

            {/* Results */}
            {run.results && run.results.length > 0 && (
                <div className="p-4 border-t border-slate-200">
                    <h4 className="text-sm font-medium text-slate-900 mb-3">Test Results</h4>
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                        {run.results.map((result, index) => (
                            <TestResultCard key={result.testId || index} result={result} />
                        ))}
                    </div>
                </div>
            )}

            {/* Path Parameters Input Modal */}
            {showParamsModal && pendingRequest && (
                <PathParamsInputModal
                    operationPath={pendingRequest.data.operationPath}
                    operationSummary={pendingRequest.data.operationSummary}
                    missingParams={pendingRequest.data.missingParams}
                    onConfirm={handleParamsConfirm}
                    onCancel={handleParamsCancel}
                />
            )}
        </div>
    );
}

