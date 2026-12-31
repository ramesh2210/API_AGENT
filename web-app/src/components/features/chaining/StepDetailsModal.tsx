import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight, CheckCircle, XCircle, AlertCircle, MinusCircle, ArrowRight, Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import MethodBadge from '@/components/common/MethodBadge';
import type { ChainStepResult } from '@/lib/api/chain.api';

interface Props {
    results: ChainStepResult[];
    index: number;
    onIndexChange: (i: number) => void;
    onClose: () => void;
}

const VERDICT = {
    passed: { icon: CheckCircle, title: 'Passed', cls: 'border-green-300 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-900/20 dark:text-green-300' },
    failed: { icon: XCircle, title: 'Failed', cls: 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300' },
    error: { icon: AlertCircle, title: 'Error – request could not complete', cls: 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-300' },
    skipped: { icon: MinusCircle, title: 'Skipped', cls: 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};

function fmt(v: any): string {
    if (v === undefined) return '';
    if (typeof v === 'string') {
        try {
            return JSON.stringify(JSON.parse(v), null, 2);
        } catch {
            return v;
        }
    }
    return JSON.stringify(v, null, 2);
}

function short(v: any): string {
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    return s.length > 60 ? `${s.slice(0, 57)}…` : s;
}

function isEmptyObj(v: any) {
    return v === undefined || v === null || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0);
}

/** Highlights {{variables}} inside JSON text. */
function Highlighted({ text }: { text: string }) {
    const parts = text.split(/(\{\{\s*[A-Za-z_][\w.-]*\s*\}\})/g);
    return (
        <>
            {parts.map((p, i) =>
                /^\{\{/.test(p) ? (
                    <mark key={i} className="rounded px-0.5 bg-emerald-400/25 text-emerald-300">
                        {p}
                    </mark>
                ) : (
                    <span key={i}>{p}</span>
                )
            )}
        </>
    );
}

function CodeBlock({ text, label, highlight }: { text: string; label: string; highlight?: boolean }) {
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(text);
            toast.success(`${label} copied`);
        } catch {
            /* clipboard blocked */
        }
    };
    return (
        <div className="relative group">
            <pre className="p-3 rounded-md bg-slate-900 text-slate-200 text-xs overflow-auto max-h-72 whitespace-pre-wrap break-all">
                {highlight ? <Highlighted text={text} /> : text || '(empty)'}
            </pre>
            {text && (
                <button
                    type="button"
                    onClick={copy}
                    title={`Copy ${label}`}
                    className="absolute top-1.5 right-1.5 p-1 rounded bg-slate-700/80 text-slate-200 opacity-0 group-hover:opacity-100 focus:opacity-100"
                >
                    <Copy className="h-3.5 w-3.5" />
                </button>
            )}
        </div>
    );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
    return (
        <section className="space-y-2">
            <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h4>
                {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
            </div>
            {children}
        </section>
    );
}

export default function StepDetailsModal({ results, index, onIndexChange, onClose }: Props) {
    const r = results[index];
    const [showHeaders, setShowHeaders] = useState(false);
    const dialogRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowLeft' && index > 0) onIndexChange(index - 1);
            if (e.key === 'ArrowRight' && index < results.length - 1) onIndexChange(index + 1);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [index, results.length, onClose, onIndexChange]);

    useEffect(() => {
        dialogRef.current?.focus();
        setShowHeaders(false);
    }, [index]);

    if (!r) return null;
    const v = VERDICT[r.status];
    const VIcon = v.icon;
    const used = r.usedVariables || [];
    const saved = Object.entries(r.extracted || {});
    const t = r.template || {};
    const writtenParts = [
        !isEmptyObj(t.pathParams) && `Path params\n${fmt(t.pathParams)}`,
        !isEmptyObj(t.queryParams) && `Query params\n${fmt(t.queryParams)}`,
        !isEmptyObj(t.headers) && `Headers\n${fmt(t.headers)}`,
        t.body !== undefined && `Body\n${fmt(t.body)}`,
    ].filter(Boolean) as string[];
    const sentText = r.request
        ? [
              `${r.request.method} ${r.request.url}`,
              !isEmptyObj(r.request.params) && `\nQuery params\n${fmt(r.request.params)}`,
              r.request.body !== undefined && `\nBody\n${fmt(r.request.body)}`,
          ]
              .filter(Boolean)
              .join('\n')
        : '';

    // Which later steps use the values saved here
    const usedLater = saved.map(([name]) => ({
        name,
        steps: results
            .map((x, i) => ({ x, i }))
            .filter(({ x, i }) => i > index && (x.usedVariables || []).some((u) => u.name === name))
            .map(({ i }) => i + 1),
    }));

    // Portal to <body> so page sections with their own stacking context (sticky panels) can't cover it
    return createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4">
            <div className="absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
            <div
                ref={dialogRef}
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-labelledby="step-details-title"
                className="relative w-full max-w-3xl max-h-[92vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl outline-none"
            >
                {/* Header */}
                <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-700">
                    <span className="flex items-center justify-center w-7 h-7 shrink-0 rounded-full bg-blue-600 text-white text-xs font-semibold">
                        {index + 1}
                    </span>
                    {r.request?.method && <MethodBadge method={r.request.method} />}
                    <div className="min-w-0 flex-1">
                        <h3 id="step-details-title" className="text-sm font-semibold truncate text-slate-900 dark:text-slate-100">
                            {r.name || r.operationId}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {r.operationId} · step {index + 1} of {results.length}
                            {r.durationMs !== undefined && ` · ${r.durationMs} ms`}
                        </p>
                    </div>
                    <button type="button" onClick={() => onIndexChange(index - 1)} disabled={index === 0} title="Previous step (←)" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30">
                        <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button type="button" onClick={() => onIndexChange(index + 1)} disabled={index === results.length - 1} title="Next step (→)" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30">
                        <ChevronRight className="h-5 w-5" />
                    </button>
                    <button type="button" onClick={onClose} title="Close (Esc)" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="overflow-y-auto px-4 py-4 space-y-5">
                    {/* Verdict */}
                    <div className={`rounded-lg border p-3 ${v.cls}`}>
                        <p className="flex items-center gap-2 text-sm font-semibold">
                            <VIcon className="h-5 w-5" /> {v.title}
                            {r.statusCode !== undefined && <span className="font-mono font-normal">· HTTP {r.statusCode}</span>}
                        </p>
                        {r.checks && r.checks.length > 0 ? (
                            <ul className="mt-2 space-y-1 text-sm">
                                {r.checks.map((c, i) => (
                                    <li key={i} className="flex items-start gap-2">
                                        {c.passed ? (
                                            <CheckCircle className="h-4 w-4 mt-0.5 shrink-0 text-green-600 dark:text-green-400" />
                                        ) : (
                                            <XCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-600 dark:text-red-400" />
                                        )}
                                        <span>
                                            {c.label}
                                            {c.passed && c.actual !== undefined && !c.label.startsWith('Response status') && (
                                                <span className="font-mono"> = {short(c.actual)}</span>
                                            )}
                                            {!c.passed && c.expected !== undefined && (
                                                <span className="block text-xs opacity-80">
                                                    Expected {Array.isArray(c.expected) ? c.expected.join(' or ') : String(c.expected)}, got {String(c.actual)}
                                                </span>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            r.error && <p className="mt-1 text-sm">{r.error}</p>
                        )}
                        {r.checks && r.error && r.status !== 'passed' && <p className="mt-2 text-xs opacity-80">{r.error}</p>}
                    </div>

                    {/* Inputs from earlier steps */}
                    <Section
                        title="Data taken from previous steps"
                        hint="Values this request needed, and the earlier step + response field each came from."
                    >
                        {used.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                None – this step doesn't use any {'{{variables}}'}; everything was written directly in the step.
                            </p>
                        ) : (
                            <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-700">
                                <table className="w-full text-xs">
                                    <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                        <tr>
                                            <th scope="col" className="text-left font-semibold px-3 py-2">Variable</th>
                                            <th scope="col" className="text-left font-semibold px-3 py-2">Value used</th>
                                            <th scope="col" className="text-left font-semibold px-3 py-2">Came from</th>
                                            <th scope="col" className="text-left font-semibold px-3 py-2">Used in</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                                        {used.map((u) => (
                                            <tr key={u.name}>
                                                <td className="px-3 py-2 font-mono text-emerald-700 dark:text-emerald-400">{`{{${u.name}}}`}</td>
                                                <td className="px-3 py-2 font-mono text-slate-800 dark:text-slate-100 break-all">
                                                    {u.value === undefined ? <span className="text-red-600">missing</span> : short(u.value)}
                                                </td>
                                                <td className="px-3 py-2 text-slate-700 dark:text-slate-300">
                                                    {u.fromStepIndex !== undefined ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => onIndexChange(u.fromStepIndex!)}
                                                            className="text-left text-blue-600 dark:text-blue-400 hover:underline"
                                                            title="Open that step"
                                                        >
                                                            Step {u.fromStepIndex + 1} ({u.fromStepName || u.fromOperationId})
                                                        </button>
                                                    ) : (
                                                        <span className="text-slate-500">not saved by any earlier step</span>
                                                    )}
                                                    {u.source && (
                                                        <span className="block font-mono text-[11px] text-slate-500">
                                                            {u.source}
                                                            {u.path ? `.${u.path}` : ''}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">{u.usedIn.join(', ')}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Section>

                    {/* Request */}
                    <Section title="Request" hint="Left: what the step says (with {{variables}}). Right: what was actually sent after filling them in.">
                        <div className="grid gap-2 md:grid-cols-[1fr_auto_1fr] items-start">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Written in the step</p>
                                <CodeBlock label="Step definition" highlight text={writtenParts.join('\n\n') || '(nothing set – built from the spec)'} />
                            </div>
                            <ArrowRight className="hidden md:block h-4 w-4 mt-8 text-slate-400" aria-hidden="true" />
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">Actually sent</p>
                                <CodeBlock label="Request" text={sentText || '(not sent)'} />
                            </div>
                        </div>
                    </Section>

                    {/* Response */}
                    <Section title="Response (output)" hint={r.response ? `HTTP ${r.response.status} ${r.response.statusText || ''}`.trim() : undefined}>
                        {r.response ? (
                            <>
                                <CodeBlock label="Response body" text={fmt(r.response.body)} />
                                {r.response.headers && Object.keys(r.response.headers).length > 0 && (
                                    <div>
                                        <button
                                            type="button"
                                            onClick={() => setShowHeaders(!showHeaders)}
                                            aria-expanded={showHeaders}
                                            className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                                        >
                                            {showHeaders ? 'Hide' : 'Show'} response headers ({Object.keys(r.response.headers).length})
                                        </button>
                                        {showHeaders && <CodeBlock label="Headers" text={fmt(r.response.headers)} />}
                                    </div>
                                )}
                            </>
                        ) : (
                            <p className="text-xs text-slate-500 dark:text-slate-400">No response – {r.error || 'the request was not sent.'}</p>
                        )}
                    </Section>

                    {/* Saved for later */}
                    <Section title="Saved for next steps" hint="Values taken from this step that later steps can use.">
                        {saved.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">Nothing saved from this step.</p>
                        ) : (
                            <ul className="space-y-1">
                                {usedLater.map(({ name, steps }) => (
                                    <li key={name} className="text-xs flex flex-wrap items-center gap-2">
                                        <span className="px-1.5 py-0.5 rounded font-mono bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                                            {`{{${name}}}`} = {short(r.extracted[name])}
                                        </span>
                                        <span className="text-slate-500 dark:text-slate-400">
                                            {steps.length ? (
                                                <>
                                                    used by{' '}
                                                    {steps.map((n, k) => (
                                                        <button
                                                            key={n}
                                                            type="button"
                                                            onClick={() => onIndexChange(n - 1)}
                                                            className="text-blue-600 dark:text-blue-400 hover:underline"
                                                        >
                                                            step {n}
                                                            {k < steps.length - 1 ? ', ' : ''}
                                                        </button>
                                                    ))}
                                                </>
                                            ) : (
                                                'not used by any later step'
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>
                </div>

                <div className="px-4 py-2 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                    Tip: use ← → to move between steps, Esc to close.
                </div>
            </div>
        </div>,
        document.body
    );
}
