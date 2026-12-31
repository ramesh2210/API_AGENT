import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Sparkles, Loader2, RotateCcw, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import MethodBadge from '@/components/common/MethodBadge';
import { llmApi } from '@/lib/api/llm.api';

type Source = 'ai' | 'schema' | 'edited';
type Field = 'body' | 'pathParams' | 'queryParams' | 'headers';

export interface EditorOperation {
    operationId: string;
    method: string;
    path: string;
    summary?: string;
}

interface Props {
    specId: string;
    operations: EditorOperation[];
    overrides: Record<string, any>;
    sources: Record<string, Source>;
    onChange: (opId: string, data: Record<string, any> | null, source: Source) => void;
    onValidityChange: (invalidOpIds: string[]) => void;
}

const FIELD_LABELS: Record<Field, { label: string; hint: string }> = {
    body: { label: 'Request body', hint: 'JSON sent as the body. Leave empty to build it from the spec.' },
    pathParams: { label: 'Path params', hint: 'Values for {placeholders} in the URL, e.g. { "petId": 1 }' },
    queryParams: { label: 'Query params', hint: 'Added after ?, e.g. { "status": "available" }' },
    headers: { label: 'Headers', hint: 'Extra headers for this operation only, e.g. { "X-Trace": "abc" }' },
};

const SOURCE_BADGE: Record<Source, { label: string; className: string }> = {
    ai: { label: 'AI generated', className: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300' },
    schema: { label: 'From schema', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' },
    edited: { label: 'Edited by you', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300' },
};

const bodyMethods = ['POST', 'PUT', 'PATCH'];

function fieldsFor(op: EditorOperation, data: Record<string, any>): Field[] {
    const fields: Field[] = [];
    const method = op.method.toUpperCase();
    if (bodyMethods.includes(method) || data.body !== undefined) fields.push('body');
    if (/\{[^}]+\}/.test(op.path) || data.pathParams) fields.push('pathParams');
    fields.push('queryParams', 'headers');
    return fields;
}

function toText(v: any): string {
    if (v === undefined || v === null) return '';
    return JSON.stringify(v, null, 2);
}

/** Skeleton for path params so the user can see which keys are expected. */
function pathParamTemplate(path: string): Record<string, string> | undefined {
    const names = (path.match(/\{([^}]+)\}/g) || []).map((m) => m.slice(1, -1));
    if (names.length === 0) return undefined;
    return Object.fromEntries(names.map((n) => [n, '']));
}

function OperationCard({
    specId,
    op,
    data,
    source,
    onChange,
    onInvalid,
}: {
    specId: string;
    op: EditorOperation;
    data: Record<string, any>;
    source?: Source;
    onChange: (data: Record<string, any> | null, source: Source) => void;
    onInvalid: (invalid: boolean) => void;
}) {
    const [open, setOpen] = useState(false);
    const [texts, setTexts] = useState<Record<Field, string>>({ body: '', pathParams: '', queryParams: '', headers: '' });
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
    const [generating, setGenerating] = useState(false);
    const fields = fieldsFor(op, data);

    // Re-sync the text boxes whenever data changes from outside (AI generate, reset),
    // but not for changes the user just typed – that would reformat mid-typing.
    const dataKey = JSON.stringify(data);
    const selfEmitted = useRef<string | null>(null);
    useEffect(() => {
        if (selfEmitted.current === dataKey) return;
        selfEmitted.current = null;
        setTexts({
            body: toText(data.body),
            pathParams: toText(data.pathParams),
            queryParams: toText(data.queryParams),
            headers: toText(data.headers),
        });
        setErrors({});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dataKey]);

    useEffect(() => {
        onInvalid(Object.values(errors).some(Boolean));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [errors]);

    const emit = (next: Record<string, any> | null) => {
        selfEmitted.current = JSON.stringify(next || {});
        onChange(next, 'edited');
    };

    const handleEdit = (field: Field, text: string) => {
        setTexts((t) => ({ ...t, [field]: text }));
        if (text.trim() === '') {
            setErrors((e) => ({ ...e, [field]: undefined }));
            const next = { ...data };
            delete next[field];
            emit(Object.keys(next).length ? next : null);
            return;
        }
        try {
            const parsed = JSON.parse(text);
            if (field !== 'body' && (typeof parsed !== 'object' || Array.isArray(parsed) || parsed === null)) {
                throw new Error('must be a JSON object like { "name": "value" }');
            }
            setErrors((e) => ({ ...e, [field]: undefined }));
            emit({ ...data, [field]: parsed });
        } catch (err: any) {
            setErrors((e) => ({ ...e, [field]: err?.message?.startsWith('must') ? err.message : 'Invalid JSON' }));
        }
    };

    const generate = async (e: React.MouseEvent) => {
        e.stopPropagation();
        setGenerating(true);
        try {
            const res: any = await llmApi.buildPayload({
                specId,
                operationId: op.operationId,
                mode: 'schema-with-llm',
                hints: { locale: 'US' },
            } as any);
            const next: Record<string, any> = { ...data };
            if (res.payload !== null && res.payload !== undefined) next.body = res.payload;
            if (res.pathParams && Object.keys(res.pathParams).length) next.pathParams = res.pathParams;
            if (res.queryParams && Object.keys(res.queryParams).length) next.queryParams = res.queryParams;
            onChange(next, res.metadata?.llmUsed ? 'ai' : 'schema');
            setOpen(true);
            toast.success(`Generated data for ${op.operationId} – edit anything before running`);
        } catch (err: any) {
            toast.error(err?.response?.data?.error?.message || err?.message || 'Generation failed');
        } finally {
            setGenerating(false);
        }
    };

    const clear = (e: React.MouseEvent) => {
        e.stopPropagation();
        onChange(null, 'edited');
    };

    const hasData = Object.keys(data).length > 0;
    const hasError = Object.values(errors).some(Boolean);
    const badge = hasData && source ? SOURCE_BADGE[source] : null;

    return (
        <div
            className={`rounded-lg border ${hasError ? 'border-red-400 dark:border-red-700' : 'border-slate-200 dark:border-slate-700'} bg-white dark:bg-slate-800/60`}
        >
            <div
                role="button"
                tabIndex={0}
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(!open))}
                className="w-full flex items-center gap-2 px-3 py-2.5 text-left cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/40 rounded-lg"
            >
                {open ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <MethodBadge method={op.method} />
                <div className="min-w-0 flex-1">
                    <p className="font-mono text-sm truncate text-slate-800 dark:text-slate-100">{op.path}</p>
                    <p className="text-xs truncate text-slate-500 dark:text-slate-400">{op.operationId}</p>
                </div>
                {hasError && <AlertCircle className="h-4 w-4 shrink-0 text-red-500" aria-label="Invalid JSON" />}
                {badge ? (
                    <span className={`hidden sm:inline shrink-0 text-[11px] font-medium px-1.5 py-0.5 rounded ${badge.className}`}>
                        {badge.label}
                    </span>
                ) : (
                    <span className="hidden sm:inline shrink-0 text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400">
                        Auto from spec
                    </span>
                )}
                <button
                    type="button"
                    onClick={generate}
                    disabled={generating}
                    title="Generate data for this operation with AI"
                    className="shrink-0 flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-900/30 disabled:opacity-50"
                >
                    {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                    <span className="hidden md:inline">AI fill</span>
                </button>
                {hasData && (
                    <button
                        type="button"
                        onClick={clear}
                        title="Clear this operation's data (values will be built from the spec)"
                        className="shrink-0 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                    >
                        <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            {open && (
                <div className="px-3 pb-3 pt-1 grid gap-3 border-t border-slate-200 dark:border-slate-700">
                    {fields.map((field) => {
                        const id = `${op.operationId}-${field}`;
                        const placeholder =
                            field === 'pathParams'
                                ? JSON.stringify(pathParamTemplate(op.path) || {}, null, 2)
                                : field === 'body'
                                    ? '{ }  ← empty = built from the spec'
                                    : '{ }';
                        return (
                            <div key={field}>
                                <label htmlFor={id} className="flex items-baseline justify-between gap-2 mb-1">
                                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                        {FIELD_LABELS[field].label}
                                    </span>
                                    <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                        {FIELD_LABELS[field].hint}
                                    </span>
                                </label>
                                <textarea
                                    id={id}
                                    value={texts[field]}
                                    onChange={(e) => handleEdit(field, e.target.value)}
                                    placeholder={placeholder}
                                    spellCheck={false}
                                    rows={field === 'body' ? Math.min(14, Math.max(4, texts.body.split('\n').length + 1)) : Math.min(8, Math.max(2, texts[field].split('\n').length + 1))}
                                    className={`w-full font-mono text-xs px-3 py-2 rounded-md border focus:outline-none focus:ring-2 ${
                                        errors[field]
                                            ? 'border-red-400 focus:ring-red-500'
                                            : 'border-slate-300 dark:border-slate-600 focus:ring-blue-500'
                                    }`}
                                />
                                {errors[field] && (
                                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                                        {errors[field]}. Fix it before running; the last valid value is kept until then.
                                    </p>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function OperationDataEditor({ specId, operations, overrides, sources, onChange, onValidityChange }: Props) {
    const [invalid, setInvalid] = useState<Record<string, boolean>>({});

    const invalidIds = useMemo(() => Object.keys(invalid).filter((k) => invalid[k]), [invalid]);
    useEffect(() => {
        onValidityChange(invalidIds);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [invalidIds.join(',')]);

    if (operations.length === 0) {
        return <p className="text-sm text-slate-500">Loading operations…</p>;
    }

    return (
        <div className="space-y-2">
            {operations.map((op) => (
                <OperationCard
                    key={op.operationId}
                    specId={specId}
                    op={op}
                    data={overrides[op.operationId] || {}}
                    source={sources[op.operationId]}
                    onChange={(data, source) => onChange(op.operationId, data, source)}
                    onInvalid={(bad) => setInvalid((prev) => (prev[op.operationId] === bad ? prev : { ...prev, [op.operationId]: bad }))}
                />
            ))}
        </div>
    );
}
