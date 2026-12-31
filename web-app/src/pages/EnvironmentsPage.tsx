import { useState, useEffect } from 'react';
import { Plus, Loader2 } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import { useEnvironmentStore } from '@/lib/stores/environment.store';
import { environmentApi } from '@/lib/api/environment.api';
import EnvironmentCard from '@/components/features/environments/EnvironmentCard';
import EnvironmentFormModal from '@/components/features/environments/EnvironmentFormModal';
import ConfirmDialog from '@/components/common/ConfirmDialog';
import type { EnvironmentConfig, CreateEnvironmentInput, UpdateEnvironmentInput } from '@/types/environment.types';
import type { EnvironmentFormData } from '@/lib/schemas/environment.schema';

export default function EnvironmentsPage() {
    const { specs, loading: specsLoading } = useSpecs();
    const {
        environments,
        loading,
        fetchEnvironments,
        createEnvironment,
        updateEnvironment,
        deleteEnvironment
    } = useEnvironmentStore();

    const [selectedSpecId, setSelectedSpecId] = useState<string>('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingEnv, setEditingEnv] = useState<EnvironmentConfig | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Fetch environments when spec changes
    useEffect(() => {
        if (selectedSpecId) {
            fetchEnvironments(selectedSpecId);
        }
    }, [selectedSpecId]);

    // Auto-select first spec
    useEffect(() => {
        if (specs.length > 0 && !selectedSpecId) {
            setSelectedSpecId(specs[0].specId);
        }
    }, [specs]);

    const handleCreate = async (data: EnvironmentFormData) => {
        const input: CreateEnvironmentInput = {
            specId: selectedSpecId || data.specId,
            name: data.name,
            description: data.description,
            baseUrl: data.baseUrl,
            authConfig: data.authConfig,
            defaultHeaders: data.defaultHeaders as Record<string, string> | undefined,
        };
        await createEnvironment(input);
    };

    const handleEdit = async (data: EnvironmentFormData) => {
        if (!editingEnv) return;
        const input: UpdateEnvironmentInput = {
            name: data.name,
            description: data.description,
            baseUrl: data.baseUrl,
            authConfig: data.authConfig,
            defaultHeaders: data.defaultHeaders as Record<string, string> | undefined,
        };
        await updateEnvironment(editingEnv.id, input);
        setEditingEnv(null);
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        await deleteEnvironment(deleteTarget);
        setDeleting(false);
        setDeleteTarget(null);
    };

    const openEditModal = async (env: EnvironmentConfig) => {
        try {
            // Fetch full environment details and open modal with that data
            const full = await environmentApi.getEnvironment(env.id);
            setEditingEnv(full || env);
        } catch (err) {
            // Fallback to provided env if fetch fails
            setEditingEnv(env);
        } finally {
            setIsFormOpen(true);
        }
    };

    const closeModal = () => {
        setIsFormOpen(false);
        setEditingEnv(null);
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">Environments</h2>
                    <p className="text-slate-500">Configure test environments with authentication</p>
                </div>
                <button
                    onClick={() => setIsFormOpen(true)}
                    disabled={specs.length === 0}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                    <Plus className="h-5 w-5" />
                    New Environment
                </button>
            </div>

            {/* Spec Selector */}
            {specs.length > 0 && (
                <div className="flex items-center gap-4">
                    <label className="text-sm font-medium text-slate-700">Specification:</label>
                    <select
                        value={selectedSpecId}
                        onChange={(e) => setSelectedSpecId(e.target.value)}
                        className="px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 transition-colors"
                    >
                        {specs.map((spec) => (
                            <option key={spec.specId} value={spec.specId} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                                {spec.title} (v{spec.version})
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* Content */}
            {specsLoading || loading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
            ) : specs.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                    <h3 className="text-lg font-semibold text-slate-900">No specifications available</h3>
                    <p className="text-slate-500 mt-2">
                        Upload a specification first to create environments.
                    </p>
                </div>
            ) : environments.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {environments.map((env) => (
                        <EnvironmentCard
                            key={env.id}
                            environment={env}
                            onEdit={openEditModal}
                            onDelete={(id) => setDeleteTarget(id)}
                        />
                    ))}
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                    <div className="mx-auto w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                        <Plus className="h-12 w-12 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">No environments yet</h3>
                    <p className="text-slate-500 mt-2 mb-6">
                        Create your first environment for this specification.
                    </p>
                    <button
                        onClick={() => setIsFormOpen(true)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        <Plus className="h-5 w-5" />
                        Create Environment
                    </button>
                </div>
            )}

            {/* Create/Edit Modal */}
            <EnvironmentFormModal
                isOpen={isFormOpen}
                onClose={closeModal}
                onSubmit={editingEnv ? handleEdit : handleCreate}
                initialData={editingEnv ? {
                    specId: editingEnv.specId,
                    name: editingEnv.name,
                    description: editingEnv.description,
                    baseUrl: editingEnv.baseUrl,
                    authConfig: editingEnv.authConfig,
                    defaultHeaders: editingEnv.defaultHeaders,
                } : undefined}
                mode={editingEnv ? 'edit' : 'create'}
                specId={selectedSpecId}
            />

            {/* Delete Confirmation */}
            <ConfirmDialog
                isOpen={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleDelete}
                title="Delete Environment"
                message="Are you sure you want to delete this environment? This action cannot be undone."
                confirmText="Delete"
                variant="danger"
                loading={deleting}
            />
        </div>
    );
}
