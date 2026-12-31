import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, Copy, Trash2, Plus, X, ArrowDown } from 'lucide-react';
import toast from 'react-hot-toast';
import MethodBadge from '@/components/common/MethodBadge';
import type { ChainStep, ChainExtract, ExtractSource } from '@/lib/api/chain.api';

interface OpInfo {
    method: string;
    path: string;
}

/** JSON textarea that only reports valid values and never reformats while typing. */
function JsonField({
    id,
    label,
    hint,
    value,
    allowNonObject,
    onChange,
    onValidity,
}: {
    id: string;
    label: string;
    hint: string;
    value: any;
    allowNonObject?: boolean;
    onChange: (v: any) => void;
    onValidity: (valid: boolean) => void;
}) {
    const toText = (v: any) => (v === undefined || v === null ? '' : JSON.stringify(v, null, 2));
    const [text, setText] = useState(toText(value));
    const [error, setError] = useState('');
    const key = JSON.stringify(value ?? null);
    const self = useRef<string | null>(null);

    useEffect(() => {
        if (self.current === key) return;
        self.current = null;
        setText(toText(value));
        setError('');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    useEffect(() => onValidity(!error), [error]); // eslint-disable-line react-hooks/exhaustive-deps

    const handle = (t: string) => {
        setText(t);
        if (!t.trim()) {
            setError('');
            self.current = JSON.stringify(null);
            onChange(undefined);
            return;
        }
        try {
            const parsed = JSON.parse(t);
            if (!allowNonObject && (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))) {
                throw new Error('Must be a JSON object, e.g. { "petId": "{{petId}}" }');
            }
            setError('');
            self.current = JSON.stringify(parsed ?? null);
            onChange(parsed);
        } catch (e: any) {
            setError(e?.message?.startsWith('Must') ? e.message : 'Invalid JSON');
        }
    };

    const lines = text.split('\n').length;
    return (
        <div>
            <label htmlFor={id} className="flex items-baseline justify-between gap-2 mb-1">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{label}</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{hint}</span>
            </label>
            <textarea
                id={id}
                value={text}
                onChange={(e) => handle(e.target.value)}
                spellCheck={false}
                placeholder="{ }"
                rows={Math.min(14, Math.max(2, lines + 1))}
                className={`w-full font-mono text-xs px-3 py-2 rounded-md border focus:outline-none focus:ring-2 ${
                    error ? 'border-red-400 focus:ring-red-500' : 'border-slate-300 dark:border-slate-600 focus:ring-blue-500'
                }`}
            />
            {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
    );
}

const SOURCES: { value: ExtractSource; label: string }[] = [
    { value: 'response.body', label: 'Response body' },
    { value: 'response.header', label: 'Response header' },
    { value: 'response.status', label: 'Response status' },
    { value: 'request.body', label: 'Request body (sent)' },
];

interface Props {
    step: ChainStep;
    index: number;
    total: number;
    op?: OpInfo;
    availableVars: string[];
    onChange: (patch: Partial<ChainStep>) => void;
    onMove: (delta: number) => void;
    onRemove: () => void;
    onDuplicate: () => void;
    onValidity: (valid: boolean) => void;
}

export default function ChainStepCard({
    step,
    index,
    total,
    op,
    availableVars,
    onChange,
    onMove,
    onRemove,
    onDuplicate,
    onValidity,
}: Props) {
    const [open, setOpen] = useState(index < 3);
    const [invalid, setInvalid] = useState<Record<string, boolean>>({});
    const [expectText, setExpectText] = useState((step.expectStatus || []).join(', '));

    useEffect(() => {
        onValidity(!Object.values(invalid).some(Boolean));
    }, [invalid]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        setExpectText((step.expectStatus || []).join(', '));
    }, [JSON.stringify(step.expectStatus)]); // eslint-disable-line react-hooks/exhaustive-deps

    const mark = (field: string) => (valid: boolean) =>
        setInvalid((p) => (p[field] === !valid ? p : { ...p, [field]: !valid }));

    const hasPathParams = /\{[^}]+\}/.test(op?.path || '') || Object.keys(step.pathParams || {}).length > 0;
    const takesBody = ['POST', 'PUT', 'PATCH'].includes((op?.method || '').toUpperCase()) || step.body !== undefined;
    const extracts = step.extract || [];
    const hasError = Object.values(invalid).some(Boolean);

    const setExtract = (i: number, patch: Partial<ChainExtract>) =>
        onChange({ extract: extracts.map((e, j) => (j === i ? { ...e, ...patch } : e)) });

    const copyVar = async (v: string) => {
        try {
            await navigator.clipboard.writeText(`{{${v}}}`);
            toast.success(`Copied {{${v}}}`);
        } catch {
            toast(`Use {{${v}}} in any field`);
        }
    };

    return (
        <div className="relative">
            <div
                className={`rounded-xl border bg-white dark:bg-slate-800/70 ${
                    hasError ? 'border-red-400 dark:border-red-700' : 'border-slate-200 dark:border-slate-700'
                }`}
            >
                {/* Header */}
                <div className="flex items-center gap-2 px-3 py-2.5">
                    <span className="flex items-center justify-center w-6 h-6 shrink-0 rounded-full bg-blue-600 text-white text-xs font-semibold">
                        {index + 1}
                    </span>
                    <button
                        type="button"
                        onClick={() => setOpen(!open)}
                        aria-expanded={open}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                    >
                        {open ? (
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : (
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        {op && <MethodBadge method={op.method} />}
                        <span className="min-w-0">
                            <span className="block font-mono text-sm truncate text-slate-800 dark:text-slate-100">
                                {op?.path || step.operationId}
                            </span>
                            <span className="block text-xs truncate text-slate-500 dark:text-slate-400">
                                {step.name || step.operationId}
                                {extracts.length > 0 && (
                                    <span className="ml-2 text-emerald-700 dark:text-emerald-400">
                                        saves {extracts.map((e) => `{{${e.var}}}`).join(', ')}
                                    </span>
                                )}
                            </span>
                        </span>
                    </button>
                    <div className="flex items-center shrink-0">
                        <button type="button" onClick={() => onMove(-1)} disabled={index === 0} title="Move up" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30">
                            <ChevronUp className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => onMove(1)} disabled={index === total - 1} title="Move down" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-30">
                            <ChevronDown className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={onDuplicate} title="Duplicate step" className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700">
                            <Copy className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={onRemove} title="Remove step" className="p-1.5 rounded-md text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20">
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                {open && (
                    <div className="px-3 pb-3 pt-2 space-y-3 border-t border-slate-200 dark:border-slate-700">
                        {/* Variables available to this step */}
                        <div className="text-xs">
                            <span className="text-slate-500 dark:text-slate-400 mr-1">Variables you can use here:</span>
                            {availableVars.length === 0 ? (
                                <span className="text-slate-400">none yet. Earlier steps save them under "Save from response".</span>
                            ) : (
                                availableVars.map((v) => (
                                    <button
                                        key={v}
                                        type="button"
                                        onClick={() => copyVar(v)}
                                        title="Copy to clipboard"
                                        className="inline-block mr-1 mb-1 px-1.5 py-0.5 rounded font-mono bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 hover:ring-1 hover:ring-emerald-500"
                                    >
                                        {`{{${v}}}`}
                                    </button>
                                ))
                            )}
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                                <label htmlFor={`${step.id}-name`} className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Step name</label>
                                <input
                                    id={`${step.id}-name`}
                                    value={step.name || ''}
                                    onChange={(e) => onChange({ name: e.target.value })}
                                    className="w-full text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div>
                                <label htmlFor={`${step.id}-expect`} className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">Expected status</label>
                                <input
                                    id={`${step.id}-expect`}
                                    value={expectText}
                                    onChange={(e) => {
                                        setExpectText(e.target.value);
                                        const codes = e.target.value
                                            .split(/[,\s]+/)
                                            .map((x) => parseInt(x, 10))
                                            .filter((n) => n >= 100 && n <= 599);
                                        onChange({ expectStatus: codes.length ? codes : undefined });
                                    }}
                                    placeholder="200, 201"
                                    className="w-full font-mono text-sm px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>

                        {hasPathParams && (
                            <JsonField id={`${step.id}-path`} label="Path params" hint='e.g. { "petId": "{{petId}}" }' value={step.pathParams} onChange={(v) => onChange({ pathParams: v })} onValidity={mark('path')} />
                        )}
                        <JsonField id={`${step.id}-query`} label="Query params" hint="added after ?" value={step.queryParams} onChange={(v) => onChange({ queryParams: v })} onValidity={mark('query')} />
                        {takesBody && (
                            <JsonField id={`${step.id}-body`} label="Request body" hint="empty = built from the spec" value={step.body} allowNonObject onChange={(v) => onChange({ body: v })} onValidity={mark('body')} />
                        )}
                        <JsonField id={`${step.id}-headers`} label="Headers" hint="extra headers for this step" value={step.headers} onChange={(v) => onChange({ headers: v })} onValidity={mark('headers')} />

                        {/* Extraction */}
                        <div>
                            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                                Save from response <span className="font-normal text-slate-500">(becomes a variable for later steps)</span>
                            </p>
                            <div className="space-y-1.5">
                                {extracts.map((ex, i) => (
                                    <div key={i} className="flex flex-wrap items-center gap-1.5">
                                        <input
                                            aria-label="Variable name"
                                            value={ex.var}
                                            onChange={(e) => setExtract(i, { var: e.target.value.replace(/[^\w.-]/g, '') })}
                                            placeholder="petId"
                                            className="w-28 font-mono text-xs px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-600"
                                        />
                                        <span className="text-xs text-slate-500">=</span>
                                        <select
                                            aria-label="Source"
                                            value={ex.from}
                                            onChange={(e) => setExtract(i, { from: e.target.value as ExtractSource })}
                                            className="text-xs px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-600"
                                        >
                                            {SOURCES.map((s) => (
                                                <option key={s.value} value={s.value}>{s.label}</option>
                                            ))}
                                        </select>
                                        {ex.from !== 'response.status' && (
                                            <input
                                                aria-label="Path"
                                                value={ex.path || ''}
                                                onChange={(e) => setExtract(i, { path: e.target.value })}
                                                placeholder={ex.from === 'response.header' ? 'Location' : 'id or data.items[0].id'}
                                                className="flex-1 min-w-[8rem] font-mono text-xs px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-600"
                                            />
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => onChange({ extract: extracts.filter((_, j) => j !== i) })}
                                            title="Remove"
                                            className="p-1 rounded-md text-slate-400 hover:text-red-600"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                                <button
                                    type="button"
                                    onClick={() => onChange({ extract: [...extracts, { var: '', from: 'response.body', path: 'id' }] })}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Add variable
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
            {index < total - 1 && (
                <div className="flex justify-center py-1 text-slate-400" aria-hidden="true">
                    <ArrowDown className="h-4 w-4" />
                </div>
            )}
        </div>
    );
}
