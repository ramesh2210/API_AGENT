import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Loader2, Server, FileText, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSpec } from '@/hooks/use-specs';
import { useSpecStore } from '@/lib/stores/spec.store';
import OperationList from '@/components/features/specs/OperationList';
import ConfirmDialog from '@/components/common/ConfirmDialog';

export default function SpecDetailPage() {
    const { specId } = useParams<{ specId: string }>();
    const navigate = useNavigate();
    const { spec, operations, loading, error } = useSpec(specId);
    const { deleteSpec } = useSpecStore();
    const [showDelete, setShowDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);

    const handleDelete = async () => {
        if (!specId) return;
        setDeleting(true);
        const success = await deleteSpec(specId);
        setDeleting(false);
        if (success) {
            navigate('/specs');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-24">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (error || !spec) {
        return (
            <div className="text-center py-12">
                <h2 className="text-xl font-semibold text-slate-900">Specification not found</h2>
                <p className="text-slate-500 mt-2">{error || 'The requested specification could not be loaded.'}</p>
                <button
                    onClick={() => navigate('/specs')}
                    className="mt-4 text-blue-600 hover:text-blue-700"
                >
                    ← Back to Specifications
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Back button */}
            <button
                onClick={() => navigate('/specs')}
                className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Specifications
            </button>

            {/* Header */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex items-start gap-4">
                        <div className="p-3 bg-blue-100 rounded-xl">
                            <FileText className="h-8 w-8 text-blue-600" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-slate-900">{spec.title}</h1>
                            <div className="flex items-center gap-3 mt-2">
                                <span className="text-sm font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                                    v{spec.version}
                                </span>
                                <span className="text-sm text-slate-500">
                                    {operations.length} operations
                                </span>
                            </div>
                            {spec.description && (
                                <p className="mt-3 text-slate-600 max-w-2xl">{spec.description}</p>
                            )}
                        </div>
                    </div>

                    <button
                        onClick={() => setShowDelete(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-red-600 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                    >
                        <Trash2 className="h-4 w-4" />
                        Delete
                    </button>
                </div>

                {/* Servers */}
                {spec.servers && spec.servers.length > 0 && (
                    <div className="mt-6 pt-6 border-t border-slate-200">
                        <h3 className="text-sm font-medium text-slate-900 mb-3">Servers</h3>
                        <div className="flex flex-wrap gap-2">
                            {spec.servers.map((server, i) => (
                                <div
                                    key={i}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg"
                                >
                                    <Server className="h-4 w-4 text-slate-400" />
                                    <span className="text-sm font-mono text-slate-700">{server.url}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Operations */}
            <div className="bg-white rounded-xl border border-slate-200">
                <div className="px-6 py-4 border-b border-slate-200">
                    <h2 className="text-lg font-semibold text-slate-900">Operations</h2>
                </div>
                <OperationList operations={operations} />
            </div>

            {/* Delete Confirmation */}
            <ConfirmDialog
                isOpen={showDelete}
                onClose={() => setShowDelete(false)}
                onConfirm={handleDelete}
                title="Delete Specification"
                message={`Are you sure you want to delete "${spec.title}"? This action cannot be undone.`}
                confirmText="Delete"
                variant="danger"
                loading={deleting}
            />
        </div>
    );
}
