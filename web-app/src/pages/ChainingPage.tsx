import { useEffect, useMemo, useState } from 'react';
import { Link2, Sparkles, Wand2, Play, RotateCcw, Loader2, Plus, Search, AlertTriangle, ListPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSpecs } from '@/hooks/use-specs';
import { useEnvironments } from '@/hooks/use-environments';
import { specApi } from '@/lib/api/spec.api';
import { chainApi, type ChainStep, type ChainAnalysis, type ChainFix } from '@/lib/api/chain.api';
import { useChainStore, newStepId } from '@/lib/stores/chain.store';
import MethodBadge from '@/components/common/MethodBadge';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import ChainStepCard from '@/components/features/chaining/ChainStepCard';
import ChainResults from '@/components/features/chaining/ChainResults';
import ChainCheck from '@/components/features/chaining/ChainCheck';

interface Op {
    operationId: string;
    method: string;
    path: string;
    summary?: string;
}

const selectCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500';

export default function ChainingPage() {
    const s = useChainStore();
    const { specs } = useSpecs();
    const { environments } = useEnvironments(s.specId || undefined);
    const [ops, setOps] = useState<Op[]>([]);
    const [filter, setFilter] = useState('');
    const [planning, setPlanning] = useState<'auto' | 'ai' | null>(null);
    const [running, setRunning] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);
    const [addOpId, setAddOpId] = useState('');
    const [analysis, setAnalysis] = useState<ChainAnalysis | null>(null);
    const [checking, setChecking] = useState(false);
    const [fixing, setFixing] = useState(false);
    const [selCheck, setSelCheck] = useState<ChainAnalysis | null>(null);
    const [confirmRun, setConfirmRun] = useState(false);

    // Live feedback on the ticked endpoints (before a chain is built)
    useEffect(() => {
        if (!s.specId || s.selectedOps.length === 0) {
            setSelCheck(null);
            return;
        }
        const t = setTimeout(() => {
            chainApi
                .checkSelection({ specId: s.specId, envName: s.envName || undefined, operationIds: s.selectedOps })
                .then(setSelCheck)
                .catch(() => setSelCheck(null));
        }, 400);
        return () => clearTimeout(t);
    }, [s.specId, s.envName, s.selectedOps]);

    // Live pre-flight check of the chain itself, re-run whenever steps change
    useEffect(() => {
        if (!s.specId || s.steps.length === 0) {
            setAnalysis(null);
            return;
        }
        setChecking(true);
        const t = setTimeout(() => {
            chainApi
                .analyze({ specId: s.specId, envName: s.envName || undefined, steps: s.steps })
                .then(setAnalysis)
                .catch(() => setAnalysis(null))
                .finally(() => setChecking(false));
        }, 500);
        return () => clearTimeout(t);
    }, [s.specId, s.envName, s.steps]);

    const applyFix = async (fix?: ChainFix) => {
        setFixing(true);
        try {
            const res = await chainApi.fix({ specId: s.specId, envName: s.envName || undefined, steps: s.steps, fix });
            s.setSteps(res.steps, s.planSource, s.warnings);
            setAnalysis(res.analysis);
            if (!fix) {
                toast.success(res.applied.length ? `Applied ${res.applied.length} fix(es)` : 'Nothing left that can be fixed automatically');
            }
        } catch (err: any) {
            toast.error(err?.response?.data?.error || err?.message || 'Fix failed');
        } finally {
            setFixing(false);
        }
    };

    const addMissingToSelection = () => {
        const extra = (selCheck?.issues || [])
            .map((i) => (i.fix?.kind === 'addProducer' ? i.fix.producerOperationId : null))
            .filter((x): x is string => !!x);
        const next = Array.from(new Set([...extra, ...s.selectedOps]));
        s.setSelectedOps(next);
        toast.success(`Added ${next.length - s.selectedOps.length} endpoint(s) the chain needs`);
    };

    useEffect(() => {
        if (!s.specId) {
            setOps([]);
            return;
        }
        let cancelled = false;
        specApi
            .getOperations(s.specId)
            .then((list: any[]) => {
                if (!cancelled)
                    setOps(list.map((o) => ({ operationId: o.operationId, method: String(o.method), path: o.path, summary: o.summary })));
            })
            .catch(() => toast.error('Could not load operations'));
        return () => {
            cancelled = true;
        };
    }, [s.specId]);

    const opById = useMemo(() => new Map(ops.map((o) => [o.operationId, o])), [ops]);
    const visibleOps = ops.filter((o) =>
        `${o.method} ${o.path} ${o.operationId} ${o.summary || ''}`.toLowerCase().includes(filter.toLowerCase())
    );

    // Variables each step can use = everything saved by earlier steps
    const varsBefore = useMemo(() => {
        const acc: string[][] = [];
        const seen: string[] = [];
        s.steps.forEach((st) => {
            acc.push([...seen]);
            (st.extract || []).forEach((e) => e.var && !seen.includes(e.var) && seen.push(e.var));
        });
        return acc;
    }, [s.steps]);

    const plan = async (mode: 'auto' | 'ai') => {
        if (!s.specId) {
            toast.error('Pick a spec first');
            return;
        }
        if (s.steps.length > 0 && !window.confirm('Replace the current chain with a new one?')) return;
        setPlanning(mode);
        try {
            const res = await chainApi.plan({
                specId: s.specId,
                envName: s.envName || undefined,
                operationIds: s.selectedOps,
                mode,
                goal: mode === 'ai' && s.goal.trim() ? s.goal.trim() : undefined,
            });
            s.setSteps(res.steps, res.source, res.warnings);
            if (res.autoPicked && res.pickedOperationIds) s.setSelectedOps(res.pickedOperationIds);
            s.setPlanNote({
                autoPicked: !!res.autoPicked,
                pickReason: res.pickReason,
                pickSource: res.pickSource,
                applied: res.applied || [],
            });
            if (res.analysis) setAnalysis(res.analysis);
            if (mode === 'ai' && res.source !== 'ai') toast('AI unavailable – used Auto-link instead', { icon: 'ℹ️' });
            else if (res.analysis && !res.analysis.ready)
                toast.error(`Chain built, but ${res.analysis.errors} step(s) will fail – see Chain check`);
            else toast.success(`Chain built with ${res.steps.length} steps – ready to run`);
        } catch (err: any) {
            toast.error(err?.response?.data?.error || err?.message || 'Could not build chain');
        } finally {
            setPlanning(null);
        }
    };

    const addManual = (opIds: string[]) => {
        const added: ChainStep[] = opIds
            .map((id) => opById.get(id))
            .filter((o): o is Op => !!o)
            .map((o) => {
                const params = (o.path.match(/\{([^}]+)\}/g) || []).map((m) => m.slice(1, -1));
                return {
                    id: newStepId(),
                    operationId: o.operationId,
                    name: o.summary || `${o.method.toUpperCase()} ${o.path}`,
                    pathParams: params.length ? Object.fromEntries(params.map((p) => [p, ''])) : undefined,
                    extract: [],
                };
            });
        if (added.length === 0) return;
        s.appendSteps(added);
    };

    const requestRun = () => {
        if (analysis && analysis.errors > 0) setConfirmRun(true);
        else run();
    };

    const run = async () => {
        setConfirmRun(false);
        if (!s.envName) {
            toast.error('Pick an environment first');
            return;
        }
        const badVars = s.steps.flatMap((st, i) => (st.extract || []).filter((e) => !e.var).map(() => i + 1));
        if (badVars.length) {
            toast.error(`Step ${badVars[0]} has a saved variable with no name`);
            return;
        }
        setRunning(true);
        s.setResult(null);
        try {
            const res = await chainApi.run({
                specId: s.specId,
                envName: s.envName,
                steps: s.steps,
                stopOnFailure: s.stopOnFailure,
                timeoutMs: s.timeoutSec * 1000,
            });
            s.setResult(res);
            const total = res.results.length;
            if (res.passed === total) toast.success(`Chain passed (${total}/${total})`);
            else toast.error(`${res.passed}/${total} steps passed`);
        } catch (err: any) {
            toast.error(err?.response?.data?.error || err?.message || 'Chain run failed');
        } finally {
            setRunning(false);
        }
    };

    const canRun = !!s.specId && !!s.envName && s.steps.length > 0 && s.invalidSteps.length === 0 && !running;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                        <Link2 className="h-6 w-6 text-blue-600" /> API Chaining
                    </h2>
                    <p className="text-slate-500">
                        Run endpoints in sequence and pass values from one response into the next request with{' '}
                        <code className="font-mono text-sm">{'{{variable}}'}</code>.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    disabled={running || (!s.specId && s.steps.length === 0)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <RotateCcw className="h-4 w-4" /> Reset
                </button>
            </div>

            {/* 1. Setup */}
            <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-4" aria-labelledby="chain-setup">
                <h3 id="chain-setup" className="text-sm font-semibold text-slate-900">1. Choose spec, environment and endpoints</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                        <label htmlFor="chain-spec" className="block text-xs font-medium text-slate-600 mb-1">Spec</label>
                        <select id="chain-spec" value={s.specId} onChange={(e) => s.setSpecId(e.target.value)} className={selectCls}>
                            <option value="">Select a spec…</option>
                            {specs.map((sp) => (
                                <option key={sp.specId} value={sp.specId}>{sp.title}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="chain-env" className="block text-xs font-medium text-slate-600 mb-1">Environment</label>
                        <select id="chain-env" value={s.envName} onChange={(e) => s.setEnvName(e.target.value)} disabled={!s.specId} className={selectCls}>
                            <option value="">{s.specId ? (environments.length ? 'Select an environment…' : 'No environments – create one first') : 'Pick a spec first'}</option>
                            {environments.map((env) => (
                                <option key={env.id} value={env.name}>{env.name} · {env.baseUrl}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {s.specId && (
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                            <div className="relative flex-1 min-w-[12rem]">
                                <Search className="h-4 w-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    value={filter}
                                    onChange={(e) => setFilter(e.target.value)}
                                    placeholder="Filter endpoints…"
                                    aria-label="Filter endpoints"
                                    className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <span className="text-xs text-slate-500">{s.selectedOps.length} selected</span>
                            <button type="button" onClick={() => s.setSelectedOps(Array.from(new Set([...s.selectedOps, ...visibleOps.map((o) => o.operationId)])))} className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
                                Select shown
                            </button>
                            <button type="button" onClick={() => s.setSelectedOps([])} className="text-xs text-slate-500 hover:underline">
                                Clear
                            </button>
                        </div>
                        <ul className="max-h-64 overflow-auto rounded-lg border border-slate-200 divide-y divide-slate-200">
                            {visibleOps.map((o) => {
                                const checked = s.selectedOps.includes(o.operationId);
                                const order = s.selectedOps.indexOf(o.operationId) + 1;
                                return (
                                    <li key={o.operationId}>
                                        <label className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-slate-50">
                                            <input type="checkbox" checked={checked} onChange={() => s.toggleOp(o.operationId)} className="w-4 h-4" />
                                            <MethodBadge method={o.method} />
                                            <span className="font-mono text-sm truncate text-slate-800 dark:text-slate-100">{o.path}</span>
                                            <span className="hidden sm:inline text-xs text-slate-500 truncate flex-1">{o.summary}</span>
                                            {checked && <span className="ml-auto text-[11px] text-slate-400">#{order}</span>}
                                        </label>
                                    </li>
                                );
                            })}
                            {visibleOps.length === 0 && <li className="px-3 py-4 text-sm text-slate-500">No endpoints match.</li>}
                        </ul>
                        {selCheck && s.steps.length === 0 && selCheck.issues.some((i) => i.severity !== 'info') && (
                            <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                                <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                                    <AlertTriangle className="h-3.5 w-3.5" /> With just these endpoints the chain will not fully work:
                                </p>
                                <ul className="mt-1 list-disc pl-5 text-xs text-amber-800 space-y-0.5">
                                    {selCheck.issues
                                        .filter((i) => i.severity !== 'info')
                                        .map((i, k) => (
                                            <li key={k}>
                                                <strong>{i.operationId}:</strong> {i.message}
                                            </li>
                                        ))}
                                </ul>
                                {selCheck.issues.some((i) => i.fix?.kind === 'addProducer') && (
                                    <button
                                        type="button"
                                        onClick={addMissingToSelection}
                                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md bg-amber-600 text-white hover:bg-amber-700"
                                    >
                                        <Plus className="h-3.5 w-3.5" /> Add the endpoints it needs
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                )}
            </section>

            {/* 2. Build */}
            <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3" aria-labelledby="chain-build">
                <h3 id="chain-build" className="text-sm font-semibold text-slate-900">2. Build the chain</h3>
                <div>
                    <label htmlFor="chain-goal" className="block text-xs font-medium text-slate-600 mb-1">
                        Goal for AI <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                        id="chain-goal"
                        value={s.goal}
                        onChange={(e) => s.setGoal(e.target.value)}
                        maxLength={500}
                        placeholder="e.g. create a pet, update its status to sold, verify it, then delete it"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => plan('auto')}
                        disabled={!!planning || !s.specId}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Order steps and link ids using naming rules – no AI"
                    >
                        {planning === 'auto' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                        {s.selectedOps.length ? 'Auto-link (no AI)' : 'Auto-pick & link (no AI)'}
                    </button>
                    <button
                        type="button"
                        onClick={() => plan('ai')}
                        disabled={!!planning || !s.specId}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-gradient-to-r from-violet-600 to-purple-600 text-white hover:from-violet-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {planning === 'ai' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        {s.selectedOps.length ? 'Build with AI' : 'Let AI pick & build'}
                    </button>
                    <button
                        type="button"
                        onClick={() => addManual(s.selectedOps)}
                        disabled={!!planning || s.selectedOps.length === 0}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Add the selected endpoints as empty steps in the order you ticked them"
                    >
                        <ListPlus className="h-4 w-4" /> Add manually
                    </button>
                </div>
                <p className="text-xs text-slate-500">
                    <strong>Nothing ticked?</strong> The tool picks a few endpoints that work together and fixes the chain so it is ready to run.{' '}
                    <strong>Ticked your own?</strong> It builds exactly those and tells you which steps will fail and why.{' '}
                    <strong>Auto-link</strong> orders create → read → update → delete and wires ids by name.{' '}
                    <strong>Build with AI</strong> also writes realistic data and follows your goal.{' '}
                    <strong>Add manually</strong> adds empty steps in the order you ticked them. Everything stays editable.
                </p>
                {s.planNote?.autoPicked && (
                    <div className="rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50 dark:bg-violet-900/30 p-3 text-xs text-violet-800 dark:text-violet-200">
                        <p>
                            <strong>{s.planNote.pickSource === 'ai' ? 'AI picked' : 'Auto-picked'} {s.selectedOps.length} endpoint(s):</strong>{' '}
                            {s.planNote.pickReason}
                        </p>
                        {s.planNote.applied.length > 0 && (
                            <p className="mt-1">Auto-fixed before handing over: {s.planNote.applied.join('; ')}.</p>
                        )}
                    </div>
                )}
                {s.warnings.length > 0 && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-amber-800 mb-1">
                            <AlertTriangle className="h-3.5 w-3.5" /> Check these before running
                        </p>
                        <ul className="list-disc pl-5 text-xs text-amber-800 space-y-0.5">
                            {s.warnings.map((w, i) => (
                                <li key={i}>{w}</li>
                            ))}
                        </ul>
                    </div>
                )}
            </section>

            {/* 3. Steps + 4. Results */}
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                <section className="xl:col-span-3 space-y-3" aria-labelledby="chain-steps">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 id="chain-steps" className="text-sm font-semibold text-slate-900">
                            3. Steps {s.steps.length > 0 && <span className="font-normal text-slate-500">({s.steps.length})</span>}
                            {s.planSource && (
                                <span className="ml-2 text-[11px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                    {s.planSource === 'ai' ? 'AI plan' : s.planSource === 'heuristic' ? 'Auto-linked' : 'Manual'}
                                </span>
                            )}
                        </h3>
                        {ops.length > 0 && (
                            <div className="flex items-center gap-1.5">
                                <select value={addOpId} onChange={(e) => setAddOpId(e.target.value)} aria-label="Endpoint to add" className="text-xs px-2 py-1.5 rounded-md border border-slate-300 dark:border-slate-600 max-w-[14rem]">
                                    <option value="">Add a step…</option>
                                    {ops.map((o) => (
                                        <option key={o.operationId} value={o.operationId}>{o.method.toUpperCase()} {o.path}</option>
                                    ))}
                                </select>
                                <button
                                    type="button"
                                    onClick={() => {
                                        addManual([addOpId]);
                                        setAddOpId('');
                                    }}
                                    disabled={!addOpId}
                                    className="p-1.5 rounded-md bg-blue-600 text-white disabled:opacity-40"
                                    title="Add step at the end"
                                >
                                    <Plus className="h-4 w-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    {s.steps.length > 0 && (
                        <ChainCheck
                            analysis={analysis}
                            checking={checking}
                            fixing={fixing}
                            onFix={(f) => applyFix(f)}
                            onFixAll={() => applyFix()}
                        />
                    )}
                    {s.steps.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                            No steps yet. Select endpoints above and choose <strong>Auto-link</strong>, <strong>Build with AI</strong> or{' '}
                            <strong>Add manually</strong>.
                        </div>
                    ) : (
                        <div>
                            {s.steps.map((st, i) => (
                                <ChainStepCard
                                    key={st.id}
                                    step={st}
                                    index={i}
                                    total={s.steps.length}
                                    op={opById.get(st.operationId)}
                                    availableVars={varsBefore[i] || []}
                                    onChange={(patch) => s.updateStep(st.id, patch)}
                                    onMove={(d) => s.moveStep(st.id, d)}
                                    onRemove={() => s.removeStep(st.id)}
                                    onDuplicate={() => s.duplicateStep(st.id)}
                                    onValidity={(valid) => s.setStepValid(st.id, valid)}
                                />
                            ))}
                        </div>
                    )}
                </section>

                <section className="xl:col-span-2" aria-labelledby="chain-run">
                    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4 xl:sticky xl:top-20">
                        <h3 id="chain-run" className="text-sm font-semibold text-slate-900">4. Run</h3>
                        <div className="flex flex-wrap items-center gap-4">
                            <label className="flex items-center gap-2 text-sm text-slate-700">
                                <input type="checkbox" checked={s.stopOnFailure} onChange={(e) => s.setStopOnFailure(e.target.checked)} className="w-4 h-4" />
                                Stop at first failure
                            </label>
                            <label className="flex items-center gap-2 text-sm text-slate-700">
                                Timeout
                                <input
                                    type="number"
                                    min={1}
                                    max={600}
                                    value={s.timeoutSec}
                                    onChange={(e) => s.setTimeoutSec(Math.max(1, Math.min(600, parseInt(e.target.value) || 30)))}
                                    className="w-16 px-2 py-1 text-sm rounded-md border border-slate-300 dark:border-slate-600"
                                />
                                s
                            </label>
                        </div>
                        <button
                            type="button"
                            onClick={requestRun}
                            disabled={!canRun}
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                            {running ? 'Running chain…' : `Run chain${s.steps.length ? ` (${s.steps.length} steps)` : ''}`}
                        </button>
                        {!canRun && !running && (
                            <p className="text-xs text-slate-500">
                                {!s.specId
                                    ? 'Pick a spec.'
                                    : !s.envName
                                        ? 'Pick an environment.'
                                        : s.steps.length === 0
                                            ? 'Add at least one step.'
                                            : s.invalidSteps.length > 0
                                                ? 'Fix the invalid JSON (red fields) first.'
                                                : ''}
                            </p>
                        )}
                        {s.result ? (
                            <ChainResults result={s.result} />
                        ) : (
                            <p className="text-sm text-slate-500">Results for each step will appear here.</p>
                        )}
                    </div>
                </section>
            </div>

            <ConfirmDialog
                isOpen={confirmRun}
                onClose={() => setConfirmRun(false)}
                onConfirm={run}
                title="This chain will probably fail"
                message={`The check found ${analysis?.errors || 0} step(s) that will fail (see Chain check). Use Fix all first, or run anyway to see the real responses.`}
                confirmText="Run anyway"
                variant="warning"
            />
            <ConfirmDialog
                isOpen={confirmReset}
                onClose={() => setConfirmReset(false)}
                onConfirm={() => {
                    s.reset();
                    setFilter('');
                    setConfirmReset(false);
                    toast.success('Chain cleared');
                }}
                title="Reset chaining?"
                message="This clears the selected spec, environment, endpoints, all steps and results."
                confirmText="Reset"
                variant="warning"
            />
        </div>
    );
}
