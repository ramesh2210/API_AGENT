import { useState } from 'react';
import { Loader2, Braces, Download, Copy, Check } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import { testgenApi } from '@/lib/api/testgen.api';
import type { TypeScriptTypeOutput } from '@/types/testgen.types';

export default function TypeScriptTypesTab() {
    const { specs, loading: specsLoading } = useSpecs();
    const [selectedSpecId, setSelectedSpecId] = useState('');
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [types, setTypes] = useState<TypeScriptTypeOutput[]>([]);
    const [indexFile, setIndexFile] = useState('');
    const [selectedType, setSelectedType] = useState<TypeScriptTypeOutput | null>(null);
    const [copied, setCopied] = useState(false);

    // Options
    const [generateZod, setGenerateZod] = useState(false);
    const [outputMode, setOutputMode] = useState<'single' | 'multiple'>('single');

    const handleGenerate = async () => {
        if (!selectedSpecId) return;

        setGenerating(true);
        setError(null);
        setTypes([]);
        setIndexFile('');
        setSelectedType(null);

        try {
            const response = await testgenApi.generateTypeScriptTypes({
                specId: selectedSpecId,
                options: {
                    generateZodSchemas: generateZod,
                    outputMode
                }
            });
            setTypes(response.types);
            setIndexFile(response.indexFile);
        } catch (err: any) {
            setError(err.message || 'Failed to generate TypeScript types');
        } finally {
            setGenerating(false);
        }
    };

    const getDisplayCode = () => {
        if (selectedType) return selectedType.code;
        return indexFile;
    };

    const getDisplayFilename = () => {
        if (selectedType) return `${selectedType.name}.ts`;
        return 'index.ts';
    };

    const handleCopy = async () => {
        await navigator.clipboard.writeText(getDisplayCode());
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const blob = new Blob([getDisplayCode()], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = getDisplayFilename();
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Form */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm transition-colors">
                <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-md">
                        <Braces className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">TypeScript Types</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Generate interfaces from schemas</p>
                    </div>
                </div>

                {/* Spec Selection */}
                <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                        Select Specification
                    </label>
                    <select
                        value={selectedSpecId}
                        onChange={(e) => setSelectedSpecId(e.target.value)}
                        className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500 outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 transition-colors"
                        disabled={specsLoading}
                    >
                        <option value="" className="bg-white dark:bg-slate-800">Choose a spec...</option>
                        {specs.map((spec) => (
                            <option key={spec.specId} value={spec.specId} className="bg-white dark:bg-slate-800">
                                {spec.title} (v{spec.version})
                            </option>
                        ))}
                    </select>
                </div>

                {/* Options */}
                {selectedSpecId && (
                    <div className="space-y-3">
                        <label className="block text-sm font-medium text-slate-700">
                            Options
                        </label>

                        {/* Output Mode (Single vs Multiple) */}
                        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-lg">
                            <button
                                onClick={() => setOutputMode('single')}
                                className={`px-3 py-2 text-sm font-medium rounded-md transition-all ${outputMode === 'single'
                                    ? 'bg-white text-cyan-700 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                                    }`}
                            >
                                Single File
                            </button>
                            <button
                                onClick={() => setOutputMode('multiple')}
                                className={`px-3 py-2 text-sm font-medium rounded-md transition-all ${outputMode === 'multiple'
                                    ? 'bg-white text-cyan-700 shadow-sm'
                                    : 'text-slate-600 hover:text-slate-900'
                                    }`}
                            >
                                Separate Files
                            </button>
                        </div>

                        <label className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                            <input
                                type="checkbox"
                                checked={generateZod}
                                onChange={(e) => setGenerateZod(e.target.checked)}
                                className="w-4 h-4 text-cyan-600 rounded focus:ring-cyan-500"
                            />
                            <div>
                                <span className="text-sm font-medium text-slate-700">Generate Zod Schemas</span>
                                <p className="text-xs text-slate-500">Add runtime validation with Zod</p>
                            </div>
                        </label>
                    </div>
                )}

                {/* Error */}
                {error && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                        {error}
                    </div>
                )}

                {/* Generate Button */}
                <button
                    onClick={handleGenerate}
                    disabled={!selectedSpecId || generating}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-medium rounded-lg hover:from-cyan-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                    {generating ? (
                        <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Generating Types...
                        </>
                    ) : (
                        <>
                            <Braces className="h-5 w-5" />
                            Generate TypeScript Types
                        </>
                    )}
                </button>

                {/* Generated Types List */}
                {types.length > 0 && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <p className="text-sm font-medium text-slate-700">Generated Files:</p>
                            <span className="text-xs text-slate-500">{types.length} files</span>
                        </div>
                        <div className="flex flex-wrap gap-2 max-h-[300px] overflow-y-auto p-2 border border-slate-200 rounded-lg">
                            <button
                                onClick={() => setSelectedType(null)}
                                className={`px-3 py-1.5 text-sm rounded-lg transition-colors border ${selectedType === null
                                    ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                            >
                                index.ts
                            </button>
                            {types.map((type) => (
                                <button
                                    key={type.name}
                                    onClick={() => setSelectedType(type)}
                                    className={`px-3 py-1.5 text-sm rounded-lg transition-colors border ${selectedType?.name === type.name
                                        ? 'bg-cyan-50 text-cyan-700 border-cyan-200'
                                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                        }`}
                                >
                                    {type.name}.ts
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Right: Code Viewer */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {indexFile ? (
                    <div className="relative h-full">
                        {/* Header */}
                        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                            <span className="text-sm font-medium text-slate-700 font-mono">
                                {getDisplayFilename()}
                            </span>
                            <div className="flex gap-2">
                                <button
                                    onClick={handleCopy}
                                    className="p-2 hover:bg-slate-200 rounded-lg"
                                    title="Copy to clipboard"
                                >
                                    {copied ? (
                                        <Check className="h-4 w-4 text-green-600" />
                                    ) : (
                                        <Copy className="h-4 w-4 text-slate-600" />
                                    )}
                                </button>
                                <button
                                    onClick={handleDownload}
                                    className="p-2 hover:bg-slate-200 rounded-lg"
                                    title="Download file"
                                >
                                    <Download className="h-4 w-4 text-slate-600" />
                                </button>
                            </div>
                        </div>

                        {/* Code */}
                        <pre className="p-4 bg-slate-900 text-slate-100 text-sm overflow-x-auto max-h-[600px] overflow-y-auto">
                            <code>{getDisplayCode()}</code>
                        </pre>
                    </div>
                ) : (
                    <div className="flex items-center justify-center h-[400px] text-slate-400">
                        <div className="text-center">
                            <Braces className="h-12 w-12 mx-auto mb-3 opacity-50" />
                            <p>Select a spec and generate TypeScript types</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
