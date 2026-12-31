import { useState } from 'react';
import { CheckCircle, XCircle, AlertCircle, MinusCircle, ChevronDown, ChevronRight, Eye } from 'lucide-react';
import StepDetailsModal from './StepDetailsModal';
import MethodBadge from '@/components/common/MethodBadge';
import type { ChainRunResult, ChainStepResult } from '@/lib/api/chain.api';

const STATUS = {
    passed: { icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/20' },
    failed: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
    error: { icon: AlertCircle, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20' },
    skipped: { icon: MinusCircle, color: 'text-slate-400', bg: 'bg-slate-50 dark:bg-slate-800' },
};

function shortUrl(url?: string) {
    if (!url) return '';
    try {
        const u = new URL(url);
        return decodeURIComponent(u.pathname) + u.search;
    } catch {
        return url;
    }
}

function pretty(v: any) {
    if (v === undefined) return '';
    return typeof v === 'string' ? v : JSON.stringify(v, null, 2);
}

function StepResult({ r, index, onDetails }: { r: ChainStepResult; index: number; onDetails: () => void }) {
    const [open, setOpen] = useState(r.status !== 'passed' && r.status !== 'skipped');
    const cfg = STATUS[r.status];
    const Icon = cfg.icon;
    return (
        <div className={`rounded-lg border border-slate-200 dark:border-slate-700 ${cfg.bg}`}>
            <div className="flex items-center">
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                className="flex-1 min-w-0 flex items-center gap-2 p-2.5 text-left"
            >
                {open ? <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />}
                <span className="text-xs font-semibold text-slate-500 w-5 shrink-0">{index + 1}.</span>
                <Icon className={`h-4 w-4 shrink-0 ${cfg.color}`} />
                {r.request?.method && <MethodBadge method={r.request.method} />}
                <span className="flex-1 min-w-0 font-mono text-xs truncate text-slate-800 dark:text-slate-100">
                    {r.request ? shortUrl(r.request.url) : r.name || r.operationId}
                </span>
                {r.statusCode !== undefined && (
                    <span className={`font-mono text-xs font-semibold ${r.status === 'passed' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                        {r.statusCode}
                    </span>
                )}
                {r.durationMs !== undefined && <span className="text-xs text-slate-500 dark:text-slate-400">{r.durationMs}ms</span>}
            </button>
            <button
                type="button"
                onClick={onDetails}
                title="See why it passed/failed, the data it used and its output"
                className="shrink-0 mr-2 inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/30"
            >
                <Eye className="h-3.5 w-3.5" /> Details
            </button>
            </div>
            {(r.usedVariables || []).length > 0 && (
                <p className="px-3 -mt-1 pb-2 pl-12 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    uses{' '}
                    {(r.usedVariables || []).map((u, k) => (
                        <span key={u.name}>
                            <span className="font-mono text-emerald-700 dark:text-emerald-400">{`{{${u.name}}}`}</span>
                            {u.fromStepIndex !== undefined ? ` ← step ${u.fromStepIndex + 1}` : ''}
                            {k < (r.usedVariables || []).length - 1 ? ', ' : ''}
                        </span>
                    ))}
                </p>
            )}
            {open && (
                <div className="px-3 pb-3 space-y-2 text-xs">
                    <p className="text-slate-600 dark:text-slate-300">{r.name || r.operationId}</p>
                    {r.error && (
                        <p className="p-2 rounded-md bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                            {r.error}
                        </p>
                    )}
                    {Object.keys(r.extracted).length > 0 && (
                        <div>
                            <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Saved variables</p>
                            <div className="flex flex-wrap gap-1">
                                {Object.entries(r.extracted).map(([k, v]) => (
                                    <span key={k} className="px-1.5 py-0.5 rounded font-mono bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                                        {k} = {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                    {r.request && (
                        <div>
                            <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">Request sent</p>
                            <pre className="p-2 rounded-md bg-slate-900 text-slate-200 overflow-auto max-h-48">
                                {`${r.request.method} ${r.request.url}`}
                                {r.request.params && Object.keys(r.request.params).length ? `\nquery: ${JSON.stringify(r.request.params)}` : ''}
                                {r.request.body !== undefined ? `\n\n${pretty(r.request.body)}` : ''}
                            </pre>
                        </div>
                    )}
                    {r.response && (
                        <div>
                            <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1">
                                Response {r.response.status} {r.response.statusText}
                                <span className="font-normal text-slate-500"> · expected {r.expectedStatus.join(' / ')}</span>
                            </p>
                            <pre className="p-2 rounded-md bg-slate-900 text-slate-300 overflow-auto max-h-56">{pretty(r.response.body) || '(empty body)'}</pre>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function ChainResults({ result }: { result: ChainRunResult }) {
    const total = result.results.length;
    const [details, setDetails] = useState<number | null>(null);
    return (
        <div className="space-y-3">
            <div className="grid grid-cols-4 gap-2 text-center">
                {[
                    { label: 'Passed', value: result.passed, cls: 'text-green-600 dark:text-green-400' },
                    { label: 'Failed', value: result.failed, cls: 'text-red-600 dark:text-red-400' },
                    { label: 'Errors', value: result.errors, cls: 'text-amber-600 dark:text-amber-400' },
                    { label: 'Skipped', value: result.skipped, cls: 'text-slate-500' },
                ].map((s) => (
                    <div key={s.label} className="rounded-lg bg-slate-50 dark:bg-slate-800 py-2">
                        <p className={`text-xl font-bold ${s.cls}`}>{s.value}</p>
                        <p className="text-[11px] text-slate-500">{s.label}</p>
                    </div>
                ))}
            </div>
            <p className="text-xs text-slate-500">
                {result.passed === total ? 'Whole chain passed.' : `${result.passed} of ${total} steps passed.`}
            </p>
            <div className="space-y-2">
                {result.results.map((r, i) => (
                    <StepResult key={r.stepId + i} r={r} index={i} onDetails={() => setDetails(i)} />
                ))}
            </div>
            {details !== null && (
                <StepDetailsModal
                    results={result.results}
                    index={details}
                    onIndexChange={(i) => setDetails(Math.max(0, Math.min(result.results.length - 1, i)))}
                    onClose={() => setDetails(null)}
                />
            )}
            {Object.keys(result.variables).length > 0 && (
                <details>
                    <summary className="text-xs text-slate-500 cursor-pointer">All variables at the end of the chain</summary>
                    <pre className="mt-1 p-2 rounded-md bg-slate-900 text-slate-200 text-xs overflow-auto max-h-48">
                        {JSON.stringify(result.variables, null, 2)}
                    </pre>
                </details>
            )}
        </div>
    );
}
