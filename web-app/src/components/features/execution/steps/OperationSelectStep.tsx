import { useState, useEffect } from 'react';
import { Check, CheckSquare, Square } from 'lucide-react';
import { useSpec } from '@/hooks/use-specs';
import { useWizard } from '@/hooks/use-execution';
import MethodBadge from '@/components/common/MethodBadge';

type TabType = 'all' | 'tag' | 'endpoint';

export default function OperationSelectStep() {
    const { specId, selectedOperations, setSelectedOperations, toggleOperation } = useWizard();
    const { spec, operations } = useSpec(specId);
    const [activeTab, setActiveTab] = useState<TabType>('all');
    const [searchTerm, setSearchTerm] = useState('');

    // Get unique tags
    const allTags = [...new Set(operations.flatMap(op => op.tags || []))];

    // Filter operations by search
    const filteredOps = operations.filter(op =>
        (op.path || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (op.summary || '').toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleSelectAll = () => {
        if (selectedOperations.length === operations.length) {
            setSelectedOperations([]);
        } else {
            setSelectedOperations(operations.map(op => op.operationId));
        }
    };

    const handleSelectByTag = (tag: string) => {
        const tagOps = operations.filter(op => op.tags?.includes(tag)).map(op => op.operationId);
        const allSelected = tagOps.every(id => selectedOperations.includes(id));

        if (allSelected) {
            setSelectedOperations(selectedOperations.filter(id => !tagOps.includes(id)));
        } else {
            setSelectedOperations([...new Set([...selectedOperations, ...tagOps])]);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-slate-900">Pick Operations</h3>
                    <p className="text-sm text-slate-500">
                        {selectedOperations.length} of {operations.length} operations selected
                    </p>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-slate-200">
                {(['all', 'tag', 'endpoint'] as TabType[]).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === tab
                            ? 'text-blue-600 border-blue-600'
                            : 'text-slate-500 border-transparent hover:text-slate-700'
                            }`}
                    >
                        {tab === 'all' ? 'Run All' : tab === 'tag' ? 'By Tag' : 'By Endpoint'}
                    </button>
                ))}
            </div>

            {/* Tab Content */}
            <div className="mt-4">
                {activeTab === 'all' && (
                    <div className="text-center py-8">
                        <button
                            onClick={handleSelectAll}
                            className={`px-6 py-3 rounded-xl text-sm font-medium transition-colors ${selectedOperations.length === operations.length
                                ? 'bg-green-100 text-green-700 border-2 border-green-500'
                                : 'bg-blue-600 text-white hover:bg-blue-700'
                                }`}
                        >
                            {selectedOperations.length === operations.length ? (
                                <>✓ All {operations.length} operations selected</>
                            ) : (
                                <>Select All {operations.length} Operations</>
                            )}
                        </button>
                    </div>
                )}

                {activeTab === 'tag' && (
                    <div className="flex flex-wrap gap-2">
                        {allTags.map((tag) => {
                            const tagOps = operations.filter(op => op.tags?.includes(tag));
                            const selectedCount = tagOps.filter(op => selectedOperations.includes(op.operationId)).length;
                            const isFullySelected = selectedCount === tagOps.length;

                            return (
                                <button
                                    key={tag}
                                    onClick={() => handleSelectByTag(tag)}
                                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${isFullySelected
                                        ? 'bg-blue-100 text-blue-700 border-2 border-blue-500'
                                        : selectedCount > 0
                                            ? 'bg-blue-50 text-blue-600 border border-blue-300'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                >
                                    {tag} ({selectedCount}/{tagOps.length})
                                </button>
                            );
                        })}
                    </div>
                )}

                {activeTab === 'endpoint' && (
                    <div className="space-y-3">
                        <input
                            type="text"
                            placeholder="Search operations..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <div className="max-h-64 overflow-y-auto space-y-1">
                            {filteredOps.map((op) => {
                                const isSelected = selectedOperations.includes(op.operationId);
                                return (
                                    <button
                                        key={op.operationId}
                                        onClick={() => toggleOperation(op.operationId)}
                                        className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
                                            }`}
                                    >
                                        {isSelected ? (
                                            <CheckSquare className="h-5 w-5 text-blue-600" />
                                        ) : (
                                            <Square className="h-5 w-5 text-slate-300" />
                                        )}
                                        <MethodBadge method={op.method} />
                                        <span className="font-mono text-sm text-slate-900 truncate">{op.path}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
