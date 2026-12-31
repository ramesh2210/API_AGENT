import { CheckCircle2, XCircle, AlertTriangle, Info, Loader2, Wrench } from 'lucide-react';
import type { ChainAnalysis, ChainFix } from '@/lib/api/chain.api';

const SEV = {
    error: { icon: XCircle, cls: 'text-red-600 dark:text-red-400', label: 'Will fail' },
    warning: { icon: AlertTriangle, cls: 'text-amber-600 dark:text-amber-400', label: 'May fail' },
    info: { icon: Info, cls: 'text-slate-500 dark:text-slate-400', label: 'Note' },
};

interface Props {
    analysis: ChainAnalysis | null;
    checking: boolean;
    fixing: boolean;
    onFix: (fix: ChainFix) => void;
    onFixAll: () => void;
    /** Title shown above the list */
    title?: string;
    compact?: boolean;
}

export default function ChainCheck({ analysis, checking, fixing, onFix, onFixAll, title = 'Chain check', compact }: Props) {
    if (!analysis && !checking) return null;
    const issues = analysis?.issues || [];
    const fixable = issues.some((i) => i.fix && i.severity !== 'info');
    const ready = analysis?.ready && (analysis?.warnings || 0) === 0;

    return (
        <div
            role="status"
            aria-live="polite"
            className={`rounded-lg border p-3 ${
                !analysis
                    ? 'border-slate-200 dark:border-slate-700'
                    : analysis.errors > 0
                        ? 'border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-900/10'
                        : analysis.warnings > 0
                            ? 'border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-900/10'
                            : 'border-green-300 dark:border-green-800 bg-green-50/60 dark:bg-green-900/10'
            }`}
        >
            <div className="flex flex-wrap items-center gap-2">
                {checking ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                ) : ready ? (
                    <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />
                ) : analysis && analysis.errors > 0 ? (
                    <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                )}
                <span className="text-sm font-semibold text-slate-900">{title}:</span>
                <span className="text-sm text-slate-700">
                    {checking && !analysis
                        ? 'checking…'
                        : ready
                            ? 'ready to run – no problems found.'
                            : `${analysis!.errors} will fail, ${analysis!.warnings} may fail`}
                </span>
                {fixable && (
                    <button
                        type="button"
                        onClick={onFixAll}
                        disabled={fixing}
                        className="ml-auto inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        {fixing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wrench className="h-3.5 w-3.5" />}
                        Fix all
                    </button>
                )}
            </div>

            {issues.length > 0 && (
                <ul className={`mt-2 space-y-1.5 ${compact ? 'max-h-48 overflow-auto' : ''}`}>
                    {issues.map((issue, i) => {
                        const s = SEV[issue.severity];
                        const Icon = s.icon;
                        return (
                            <li key={i} className="flex items-start gap-2 text-xs">
                                <Icon className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${s.cls}`} aria-label={s.label} />
                                <div className="flex-1 min-w-0">
                                    {issue.stepIndex !== undefined && (
                                        <span className="font-semibold text-slate-700 dark:text-slate-200 mr-1">
                                            Step {issue.stepIndex + 1}
                                            {issue.operationId ? ` (${issue.operationId})` : ''}:
                                        </span>
                                    )}
                                    <span className="text-slate-700 dark:text-slate-300">{issue.message}</span>
                                </div>
                                {issue.fix && issue.severity !== 'info' && (
                                    <button
                                        type="button"
                                        onClick={() => onFix(issue.fix!)}
                                        disabled={fixing}
                                        className="shrink-0 px-2 py-0.5 rounded-md border border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-900/30 disabled:opacity-50"
                                    >
                                        {issue.fixLabel || 'Fix'}
                                    </button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
