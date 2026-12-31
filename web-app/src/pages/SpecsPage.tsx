import { useState, useMemo } from 'react';
import { Plus, Search, Loader2 } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import SpecCard from '@/components/features/specs/SpecCard';
import SpecUploadModal from '@/components/features/specs/SpecUploadModal';
import ConfirmDialog from '@/components/common/ConfirmDialog';

export default function SpecsPage() {
    const { specs, loading, deleteSpec, refetch } = useSpecs();
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Filter specs based on search
    const filteredSpecs = useMemo(() => {
        if (!searchQuery.trim()) return specs;
        const query = searchQuery.toLowerCase();
        return specs.filter(
            (spec) =>
                spec.title.toLowerCase().includes(query) ||
                spec.version.toLowerCase().includes(query)
        );
    }, [specs, searchQuery]);

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        await deleteSpec(deleteTarget);
        setDeleting(false);
        setDeleteTarget(null);
    };

    const handleUploadSuccess = () => {
        refetch();
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">API Specifications</h2>
                    <p className="text-slate-500">Manage your Swagger and OpenAPI specifications</p>
                </div>
                <button
                    onClick={() => setIsUploadOpen(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                    <Plus className="h-5 w-5" />
                    Upload Spec
                </button>
            </div>

            {/* Search */}
            <div className="flex items-center gap-4">
                <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search specifications..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                </div>
            </div>

            {/* Content */}
            {loading ? (
                <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                </div>
            ) : filteredSpecs.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredSpecs.map((spec) => (
                        <SpecCard
                            key={spec.specId}
                            spec={spec}
                            onDelete={(id) => setDeleteTarget(id)}
                        />
                    ))}
                </div>
            ) : specs.length > 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                    <Search className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-slate-900">No results found</h3>
                    <p className="text-slate-500 mt-2">
                        No specifications match "{searchQuery}"
                    </p>
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                    <div className="mx-auto w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                        <Plus className="h-12 w-12 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">No specifications yet</h3>
                    <p className="text-slate-500 mt-2 mb-6">
                        Upload your first Swagger or OpenAPI specification to get started.
                    </p>
                    <button
                        onClick={() => setIsUploadOpen(true)}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                        <Plus className="h-5 w-5" />
                        Upload Your First Spec
                    </button>
                </div>
            )}

            {/* Upload Modal */}
            <SpecUploadModal
                isOpen={isUploadOpen}
                onClose={() => setIsUploadOpen(false)}
                onSuccess={handleUploadSuccess}
            />

            {/* Delete Confirmation */}
            <ConfirmDialog
                isOpen={!!deleteTarget}
                onClose={() => setDeleteTarget(null)}
                onConfirm={handleDelete}
                title="Delete Specification"
                message="Are you sure you want to delete this specification? This action cannot be undone."
                confirmText="Delete"
                variant="danger"
                loading={deleting}
            />
        </div>
    );
}
