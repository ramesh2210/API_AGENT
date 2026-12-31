import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Trash2, ExternalLink, Pencil, Check, X } from 'lucide-react';
import type { SpecSummary } from '@/types/spec.types';
import { usePreferences } from '@/hooks/use-theme';
import { formatDate } from '@/lib/utils/date';
import { useSpecStore } from '@/lib/stores/spec.store';

interface SpecCardProps {
    spec: SpecSummary;
    onDelete: (specId: string) => void;
}

export default function SpecCard({ spec, onDelete }: SpecCardProps) {
    const navigate = useNavigate();
    const { dateFormat } = usePreferences();
    const renameSpec = useSpecStore((s) => s.renameSpec);
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(spec.title);
    const [saving, setSaving] = useState(false);

    const handleClick = () => {
        if (!editing) navigate(`/specs/${spec.specId}`);
    };

    const handleDelete = (e: React.MouseEvent) => {
        e.stopPropagation();
        onDelete(spec.specId);
    };

    const startEdit = (e: React.MouseEvent) => {
        e.stopPropagation();
        setDraft(spec.title);
        setEditing(true);
    };

    const cancelEdit = (e?: React.SyntheticEvent) => {
        e?.stopPropagation();
        setEditing(false);
    };

    const saveEdit = async (e?: React.SyntheticEvent) => {
        e?.stopPropagation();
        const name = draft.trim();
        if (!name || name === spec.title) return cancelEdit();
        setSaving(true);
        const ok = await renameSpec(spec.specId, name);
        setSaving(false);
        if (ok) setEditing(false);
    };

    return (
        <div
            onClick={handleClick}
            className={`group bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-all duration-200 ${editing ? '' : 'cursor-pointer hover:shadow-lg hover:border-blue-200 dark:hover:border-blue-800'}`}
        >
            <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg shrink-0">
                        <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                        {editing ? (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <input
                                    autoFocus
                                    value={draft}
                                    maxLength={200}
                                    disabled={saving}
                                    onChange={(e) => setDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') saveEdit(e);
                                        if (e.key === 'Escape') cancelEdit(e);
                                    }}
                                    aria-label="Spec name"
                                    className="w-full min-w-0 px-2 py-1 text-sm font-semibold border border-blue-400 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <button
                                    onClick={saveEdit}
                                    disabled={saving}
                                    className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-md"
                                    title="Save name"
                                >
                                    <Check className="h-4 w-4" />
                                </button>
                                <button
                                    onClick={cancelEdit}
                                    disabled={saving}
                                    className="p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md"
                                    title="Cancel"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        ) : (
                            <h3
                                className="font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors truncate"
                                title={spec.title}
                            >
                                {spec.title}
                            </h3>
                        )}
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-0.5 rounded mt-1 inline-block">
                            v{spec.version}
                        </span>
                    </div>
                </div>

                {!editing && (
                    <div className="flex items-center shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-all">
                        <button
                            onClick={startEdit}
                            className="p-2 text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg"
                            title="Rename spec"
                        >
                            <Pencil className="h-4 w-4" />
                        </button>
                        <button
                            onClick={handleDelete}
                            className="p-2 text-slate-400 dark:text-slate-500 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"
                            title="Delete spec"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                )}
            </div>

            <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-slate-900 dark:text-white">{spec.operationCount}</span> operations
                </span>
                <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="text-xs">View Details</span>
                    <ExternalLink className="h-3 w-3" />
                </div>
            </div>

            {spec.createdAt && (
                <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    Added {formatDate(spec.createdAt, dateFormat)}
                </p>
            )}
        </div>
    );
}
