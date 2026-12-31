import { useState, useEffect } from 'react';
import { Loader2, Zap, FileCode, Check } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import { useTestGen } from '@/hooks/use-testgen';
import type { TestGenerationSelection, TestGenerationOptions } from '@/types/testgen.types';

export default function TestGenForm() {
    const { specs, loading: specsLoading } = useSpecs();
    const {
        selectedSpecId,
        selection,
        options,
        generating,
        error,
        setSpecId,
        setSelection,
        setOptions,
        generateTests,
        clearError,
    } = useTestGen();

    const [activeTab, setActiveTab] = useState<'all' | 'tag' | 'endpoint'>('all');
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [selectedOperationIds, setSelectedOperationIds] = useState<string[]>([]);
    const [availableTags, setAvailableTags] = useState<string[]>([]);
    const [availableOperations, setAvailableOperations] = useState<any[]>([]);

    // Fetch tags and operations when spec changes
    useEffect(() => {
        if (selectedSpecId) {
            // Fetch tags and operations for selected spec
            fetch(`/api/spec/${selectedSpecId}/tags`)
                .then(res => res.json())
                // API returns tag summaries ({ name, operationCount, operations }) – keep just the names
                .then(data =>
                    setAvailableTags(
                        (data.tags || [])
                            .map((t: any) => (typeof t === 'string' ? t : t?.name))
                            .filter((t: any): t is string => typeof t === 'string' && t.length > 0)
                    )
                )
                .catch(() => setAvailableTags([]));

            fetch(`/api/spec/${selectedSpecId}/operations`)
                .then(res => res.json())
                .then(data => setAvailableOperations(data.operations || []))
                .catch(() => setAvailableOperations([]));
        }
    }, [selectedSpecId]);

    // Update selection based on tab
    useEffect(() => {
        if (activeTab === 'all') {
            setSelection({ mode: 'full' });
        } else if (activeTab === 'tag' && selectedTags.length > 0) {
            setSelection({ mode: 'tag', tags: selectedTags });
        } else if (activeTab === 'endpoint' && selectedOperationIds.length > 0) {
            setSelection({ mode: 'single', operationIds: selectedOperationIds });
        }
    }, [activeTab, selectedTags, selectedOperationIds, setSelection]);

    const handleGenerate = async () => {
        clearError();
        await generateTests();
    };

    const toggleOption = (key: keyof TestGenerationOptions) => {
        setOptions({ ...options, [key]: !options[key] });
    };

    const toggleTag = (tag: string) => {
        setSelectedTags(prev =>
            prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
        );
    };

    const toggleOperation = (opId: string) => {
        setSelectedOperationIds(prev =>
            prev.includes(opId) ? prev.filter(id => id !== opId) : [...prev, opId]
        );
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                    <FileCode className="h-5 w-5 text-white" />
                </div>
                <div>
                    <h2 className="text-lg font-semibold text-slate-900">Generate Test Code</h2>
                    <p className="text-sm text-slate-500">Create Jest + Axios tests from your spec</p>
                </div>
            </div>

            {/* Section 1: Spec Selection */}
            <div className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">
                    Select Specification
                </label>
                <select
                    value={selectedSpecId}
                    onChange={(e) => setSpecId(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500 outline-none"
                    disabled={specsLoading}
                >
                    <option value="">Choose a spec...</option>
                    {specs.map((spec) => (
                        <option key={spec.specId} value={spec.specId}>
                            {spec.title} (v{spec.version})
                        </option>
                    ))}
                </select>
            </div>

            {/* Section 2: Operation Selection */}
            {selectedSpecId && (
                <div className="space-y-3">
                    <label className="block text-sm font-medium text-slate-700">
                        Select Operations
                    </label>

                    {/* Tab selector */}
                    <div className="flex border border-slate-200 rounded-lg overflow-hidden">
                        {[
                            { key: 'all', label: 'Run All' },
                            { key: 'tag', label: 'By Tag' },
                            { key: 'endpoint', label: 'By Endpoint' },
                        ].map((tab) => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key as any)}
                                className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${activeTab === tab.key
                                        ? 'bg-violet-100 text-violet-700'
                                        : 'bg-white text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    {/* Tab content */}
                    {activeTab === 'all' && (
                        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                            <div className="flex items-center gap-2 text-green-700">
                                <Check className="h-5 w-5" />
                                <span className="font-medium">All operations selected</span>
                            </div>
                            <p className="text-sm text-green-600 mt-1">
                                Tests will be generated for all {availableOperations.length} operations
                            </p>
                        </div>
                    )}

                    {activeTab === 'tag' && (
                        <div className="flex flex-wrap gap-2 p-3 border border-slate-200 rounded-lg max-h-40 overflow-y-auto">
                            {availableTags.length === 0 ? (
                                <p className="text-sm text-slate-500">No tags available</p>
                            ) : (
                                availableTags.map((tag) => (
                                    <button
                                        key={tag}
                                        onClick={() => toggleTag(tag)}
                                        className={`px-3 py-1.5 text-sm rounded-full transition-colors ${selectedTags.includes(tag)
                                                ? 'bg-violet-600 text-white'
                                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                                            }`}
                                    >
                                        {tag}
                                    </button>
                                ))
                            )}
                        </div>
                    )}

                    {activeTab === 'endpoint' && (
                        <div className="space-y-2 p-3 border border-slate-200 rounded-lg max-h-48 overflow-y-auto">
                            {availableOperations.length === 0 ? (
                                <p className="text-sm text-slate-500">No operations available</p>
                            ) : (
                                availableOperations.map((op) => (
                                    <label
                                        key={op.operationId}
                                        className="flex items-center gap-3 p-2 hover:bg-slate-50 rounded cursor-pointer"
                                    >
                                        <input
                                            type="checkbox"
                                            checked={selectedOperationIds.includes(op.operationId)}
                                            onChange={() => toggleOperation(op.operationId)}
                                            className="w-4 h-4 text-violet-600 rounded focus:ring-violet-500"
                                        />
                                        <span className={`px-2 py-0.5 text-xs font-medium rounded ${op.method === 'GET' ? 'bg-blue-100 text-blue-700' :
                                                op.method === 'POST' ? 'bg-green-100 text-green-700' :
                                                    op.method === 'PUT' ? 'bg-yellow-100 text-yellow-700' :
                                                        op.method === 'DELETE' ? 'bg-red-100 text-red-700' :
                                                            'bg-slate-100 text-slate-700'
                                            }`}>
                                            {op.method}
                                        </span>
                                        <span className="text-sm font-mono text-slate-600 truncate">
                                            {op.path}
                                        </span>
                                    </label>
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* Section 3: Options */}
            {selectedSpecId && (
                <div className="space-y-3">
                    <label className="block text-sm font-medium text-slate-700">
                        Test Options
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                        {[
                            { key: 'includeNegativeTests', label: 'Negative Tests' },
                            { key: 'includeValidationTests', label: 'Validation Tests' },
                            { key: 'includeAuthTests', label: 'Auth Tests' },
                            { key: 'includeBoundaryTests', label: 'Boundary Tests' },
                        ].map((opt) => (
                            <label
                                key={opt.key}
                                className="flex items-center gap-2 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50"
                            >
                                <input
                                    type="checkbox"
                                    checked={!!options[opt.key as keyof TestGenerationOptions]}
                                    onChange={() => toggleOption(opt.key as keyof TestGenerationOptions)}
                                    className="w-4 h-4 text-violet-600 rounded focus:ring-violet-500"
                                />
                                <span className="text-sm text-slate-700">{opt.label}</span>
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* Error display */}
            {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                    {error}
                </div>
            )}

            {/* Generate button */}
            <button
                onClick={handleGenerate}
                disabled={!selectedSpecId || generating}
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-medium rounded-lg hover:from-violet-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
                {generating ? (
                    <>
                        <Loader2 className="h-5 w-5 animate-spin" />
                        Generating Tests...
                    </>
                ) : (
                    <>
                        <Zap className="h-5 w-5" />
                        Generate Tests
                    </>
                )}
            </button>
        </div>
    );
}
