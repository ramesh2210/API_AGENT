import { useState, useEffect } from 'react';
import { Loader2, Zap, Braces } from 'lucide-react';
import { useWizard } from '@/hooks/use-execution';
import { specApi } from '@/lib/api/spec.api';
import { llmApi } from '@/lib/api/llm.api';
import OperationDataEditor, { type EditorOperation } from '../OperationDataEditor';
import toast from 'react-hot-toast';

export default function ConfigOptionsStep() {
    const { specId, selectedOperations, options, setOptions } = useWizard();
    const [operations, setOperations] = useState<EditorOperation[]>([]);

    // Batch generation state
    const [batchGenerating, setBatchGenerating] = useState(false);
    const [batchMode, setBatchMode] = useState<'schema-only' | 'schema-with-llm'>('schema-with-llm');

    const overrides: Record<string, any> = options.operationOverrides || {};
    const sources = options.overrideSources || {};

    // Load method/path for the selected operations (in selection order)
    useEffect(() => {
        if (!specId || selectedOperations.length === 0) return;
        let cancelled = false;
        specApi
            .getOperations(specId)
            .then((all: any[]) => {
                if (cancelled) return;
                const byId = new Map(all.map((op) => [op.operationId, op]));
                setOperations(
                    selectedOperations
                        .map((id) => byId.get(id))
                        .filter(Boolean)
                        .map((op: any) => ({
                            operationId: op.operationId,
                            method: String(op.method),
                            path: op.path,
                            summary: op.summary,
                        }))
                );
            })
            .catch((error) => console.error('Failed to fetch operations:', error));
        return () => {
            cancelled = true;
        };
    }, [specId, selectedOperations]);

    const updateOperation = (opId: string, data: Record<string, any> | null, source: 'ai' | 'schema' | 'edited') => {
        const nextOverrides = { ...overrides };
        const nextSources = { ...sources };
        if (data && Object.keys(data).length > 0) {
            nextOverrides[opId] = data;
            nextSources[opId] = source;
        } else {
            delete nextOverrides[opId];
            delete nextSources[opId];
        }
        setOptions({ operationOverrides: nextOverrides, overrideSources: nextSources });
    };

    // Batch generation handler
    const handleBatchGenerate = async () => {
        if (!specId || selectedOperations.length === 0) {
            toast.error('No operations selected');
            return;
        }

        const edited = selectedOperations.filter((id) => sources[id] === 'edited');
        if (
            edited.length > 0 &&
            !window.confirm(
                `${edited.length} operation(s) have data you edited. Generating will replace it. Continue?`
            )
        ) {
            return;
        }

        setBatchGenerating(true);
        const toastId = toast.loading(`Generating data for ${selectedOperations.length} operation(s)...`);

        try {
            const response = await llmApi.batchGeneratePayloads({
                specId,
                operationIds: selectedOperations,
                mode: batchMode,
                hints: { locale: 'US' },
            });

            const nextOverrides = { ...overrides };
            const nextSources = { ...sources };
            for (const result of response.results) {
                if (!result.success || !result.output) continue;
                const { payload, pathParams, queryParams } = result.output as any;
                const entry: Record<string, any> = {};
                if (payload !== null && payload !== undefined) entry.body = payload;
                if (pathParams && Object.keys(pathParams).length > 0) entry.pathParams = pathParams;
                if (queryParams && Object.keys(queryParams).length > 0) entry.queryParams = queryParams;
                // keep any custom headers the user already added
                if (nextOverrides[result.operationId]?.headers) entry.headers = nextOverrides[result.operationId].headers;
                if (Object.keys(entry).length > 0) {
                    nextOverrides[result.operationId] = entry;
                    nextSources[result.operationId] = (result.output as any).metadata?.llmUsed ? 'ai' : 'schema';
                }
            }

            setOptions({ operationOverrides: nextOverrides, overrideSources: nextSources });

            const { succeeded, failed, total } = response.summary;
            toast.success(`Generated ${succeeded}/${total}. Review and edit below before running.`, { id: toastId });
            if (failed > 0) toast.error(`${failed} operation(s) failed to generate`);
        } catch (error: any) {
            console.error('Batch generation failed:', error);
            toast.error(`Batch generation failed: ${error.message || 'Unknown error'}`, { id: toastId });
        } finally {
            setBatchGenerating(false);
        }
    };

    const invalidCount = options.invalidOverrideOps?.length || 0;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold text-slate-900">Configure Options</h3>
                <p className="text-sm text-slate-500">Customize test execution settings</p>
            </div>

            {/* Per-operation request data */}
            <section aria-labelledby="request-data-heading" className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                        <h4 id="request-data-heading" className="text-sm font-semibold text-slate-900">
                            Request data
                        </h4>
                        <p className="text-xs text-slate-500">
                            Generate with AI, then edit any field. <strong>What you see here is exactly what gets sent.</strong>{' '}
                            Empty fields are built from the spec.
                        </p>
                    </div>
                </div>

                {/* Generate for all */}
                <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg border border-emerald-200 bg-gradient-to-r from-emerald-50 to-cyan-50">
                    <Zap className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="text-sm font-medium text-emerald-800 mr-auto">
                        Generate for all {selectedOperations.length} operation{selectedOperations.length === 1 ? '' : 's'}
                    </span>
                    <select
                        value={batchMode}
                        onChange={(e) => setBatchMode(e.target.value as any)}
                        aria-label="Generation mode"
                        className="text-xs px-2 py-1.5 border border-emerald-300 dark:border-emerald-700 rounded-md focus:ring-2 focus:ring-emerald-500"
                        disabled={batchGenerating}
                    >
                        <option value="schema-with-llm">Schema + AI</option>
                        <option value="schema-only">Schema only</option>
                    </select>
                    <button
                        type="button"
                        onClick={handleBatchGenerate}
                        disabled={batchGenerating || !specId}
                        className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-cyan-600 text-white text-sm font-medium rounded-md hover:from-emerald-700 hover:to-cyan-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {batchGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                        {batchGenerating ? 'Generating…' : 'Generate'}
                    </button>
                </div>

                <OperationDataEditor
                    specId={specId}
                    operations={operations}
                    overrides={overrides}
                    sources={sources}
                    onChange={updateOperation}
                    onValidityChange={(ids) => setOptions({ invalidOverrideOps: ids })}
                />

                {invalidCount > 0 && (
                    <p role="alert" className="text-xs text-red-600">
                        {invalidCount} operation{invalidCount === 1 ? ' has' : 's have'} invalid JSON. Fix it to continue.
                    </p>
                )}

                <details className="group">
                    <summary className="inline-flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer select-none hover:text-slate-700">
                        <Braces className="h-3.5 w-3.5" /> View everything that will be sent as JSON
                    </summary>
                    <pre className="mt-2 max-h-64 overflow-auto rounded-md bg-slate-900 p-3 text-xs text-slate-200">
                        {JSON.stringify(
                            Object.fromEntries(Object.entries(overrides).filter(([k]) => selectedOperations.includes(k))),
                            null,
                            2
                        )}
                    </pre>
                </details>
            </section>

            <div className="grid gap-6 sm:grid-cols-2">
                {/* Timeout */}
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                        Timeout (seconds)
                    </label>
                    <input
                        type="number"
                        min={1}
                        max={120}
                        value={options.timeout}
                        onChange={(e) => setOptions({ timeout: parseInt(e.target.value) || 30 })}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="mt-1 text-xs text-slate-500">Maximum wait time per request</p>
                </div>

                {/* Retry Count */}
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-2">
                        Retry Count
                    </label>
                    <select
                        value={options.retryCount}
                        onChange={(e) => setOptions({ retryCount: parseInt(e.target.value) })}
                        className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 transition-colors"
                    >
                        <option value={0} className="bg-white dark:bg-slate-800">No retries</option>
                        <option value={1} className="bg-white dark:bg-slate-800">1 retry</option>
                        <option value={2} className="bg-white dark:bg-slate-800">2 retries</option>
                        <option value={3} className="bg-white dark:bg-slate-800">3 retries</option>
                    </select>
                    <p className="mt-1 text-xs text-slate-500">Number of retries for failed tests</p>
                </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-3">
                <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">Test Types</h4>

                <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-sm">
                    <input
                        type="checkbox"
                        checked={options.includeNegativeTests}
                        onChange={(e) => setOptions({ includeNegativeTests: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <div>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">Include Negative Tests</span>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Sends an empty body and expects a 4xx. Only added for operations whose body has required fields.</p>
                    </div>
                </label>

                <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-sm">
                    <input
                        type="checkbox"
                        checked={options.includeAuthTests}
                        onChange={(e) => setOptions({ includeAuthTests: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <div>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">Include Auth Tests</span>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Calls without credentials and expects 401/403. Only added for operations the spec marks as secured.</p>
                    </div>
                </label>

                <label className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800 rounded-lg opacity-60 cursor-not-allowed shadow-sm">
                    <input
                        type="checkbox"
                        disabled
                        checked={false}
                        onChange={(e) => setOptions({ includeBoundaryTests: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                    />
                    <div>
                        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">Include Boundary Tests <span className="ml-1 text-[11px] font-normal px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">coming soon</span></span>
                        <p className="text-xs text-slate-500 dark:text-slate-400">Test with min/max values and limits</p>
                    </div>
                </label>
            </div>
        </div>
    );
}
