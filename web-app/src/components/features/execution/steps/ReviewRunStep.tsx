import { FileText, Settings2, Zap, Clock } from 'lucide-react';
import { useWizard } from '@/hooks/use-execution';
import { useSpecs } from '@/hooks/use-specs';
import { useEnvironments } from '@/hooks/use-environments';

export default function ReviewRunStep() {
    const { specId, envName, selectedOperations, options } = useWizard();
    const { specs } = useSpecs();
    const { environments } = useEnvironments(specId);

    const spec = specs.find(s => s.specId === specId);
    const env = environments.find(e => e.name === envName);

    // Estimate duration (rough estimate: 2 seconds per operation)
    const estimatedDuration = selectedOperations.length * 2;
    const formatDuration = (seconds: number) => {
        if (seconds < 60) return `~${seconds}s`;
        return `~${Math.ceil(seconds / 60)}m`;
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold text-slate-900">Review & Run</h3>
                <p className="text-sm text-slate-500">Confirm your test configuration</p>
            </div>

            {/* Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2">
                {/* Spec */}
                <div className="p-4 bg-blue-50 rounded-xl">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 rounded-lg">
                            <FileText className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                            <p className="text-xs text-blue-600 font-medium">Specification</p>
                            <p className="font-semibold text-slate-900">{spec?.title || 'Unknown'}</p>
                            <p className="text-xs text-slate-500">v{spec?.version}</p>
                        </div>
                    </div>
                </div>

                {/* Environment */}
                <div className="p-4 bg-green-50 rounded-xl">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-green-100 rounded-lg">
                            <Settings2 className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                            <p className="text-xs text-green-600 font-medium">Environment</p>
                            <p className="font-semibold text-slate-900">{env?.name || 'Unknown'}</p>
                            <p className="text-xs text-slate-500 truncate">{env?.baseUrl}</p>
                        </div>
                    </div>
                </div>

                {/* Operations */}
                <div className="p-4 bg-purple-50 rounded-xl">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-100 rounded-lg">
                            <Zap className="h-5 w-5 text-purple-600" />
                        </div>
                        <div>
                            <p className="text-xs text-purple-600 font-medium">Operations</p>
                            <p className="font-semibold text-slate-900">{selectedOperations.length} selected</p>
                            <p className="text-xs text-slate-500">Ready to execute</p>
                        </div>
                    </div>
                </div>

                {/* Estimated Duration */}
                <div className="p-4 bg-amber-50 rounded-xl">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-amber-100 rounded-lg">
                            <Clock className="h-5 w-5 text-amber-600" />
                        </div>
                        <div>
                            <p className="text-xs text-amber-600 font-medium">Estimated Duration</p>
                            <p className="font-semibold text-slate-900">{formatDuration(estimatedDuration)}</p>
                            <p className="text-xs text-slate-500">Approximate time</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Exactly what will be sent */}
            <div className="p-4 bg-slate-50 rounded-xl">
                <h4 className="text-sm font-medium text-slate-900">Request data per operation</h4>
                <p className="text-xs text-slate-500 mb-3">
                    This is what each happy-path request will send. Go back to Options to change it.
                </p>
                <ul className="space-y-2">
                    {selectedOperations.map((opId) => {
                        const data = (options.operationOverrides || {})[opId];
                        const source = options.overrideSources?.[opId];
                        const sourceLabel =
                            source === 'ai' ? 'AI generated' : source === 'edited' ? 'Edited by you' : source === 'schema' ? 'From schema' : null;
                        return (
                            <li key={opId} className="rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                <details>
                                    <summary className="flex items-center gap-2 px-3 py-2 cursor-pointer text-sm">
                                        <span className="font-mono text-slate-800 dark:text-slate-100 truncate flex-1">{opId}</span>
                                        {sourceLabel ? (
                                            <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                                {sourceLabel}
                                            </span>
                                        ) : (
                                            <span className="text-[11px] text-slate-400">Auto from spec</span>
                                        )}
                                    </summary>
                                    <pre className="mx-3 mb-3 max-h-56 overflow-auto rounded-md bg-slate-900 p-3 text-xs text-slate-200">
                                        {data
                                            ? JSON.stringify(data, null, 2)
                                            : '// Nothing set – body, path and required query params are built from the spec'}
                                    </pre>
                                </details>
                            </li>
                        );
                    })}
                </ul>
            </div>

            {/* Options Summary */}
            <div className="p-4 bg-slate-50 rounded-xl">
                <h4 className="text-sm font-medium text-slate-900 mb-2">Configuration</h4>
                <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-white rounded text-xs text-slate-600">
                        Timeout: {options.timeout}s
                    </span>
                    <span className="px-2 py-1 bg-white rounded text-xs text-slate-600">
                        Retries: {options.retryCount}
                    </span>
                    {options.includeNegativeTests && (
                        <span className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs">Negative Tests</span>
                    )}
                    {options.includeAuthTests && (
                        <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs">Auth Tests</span>
                    )}
                    {options.includeBoundaryTests && (
                        <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded text-xs">Boundary Tests</span>
                    )}
                </div>
            </div>
        </div>
    );
}
