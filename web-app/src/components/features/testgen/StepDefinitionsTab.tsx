import { useState } from 'react';
import { Loader2, Code2, Download, Copy, Check } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import { testgenApi } from '@/lib/api/testgen.api';
import type { StepDefinitionsOutput } from '@/types/testgen.types';

export default function StepDefinitionsTab() {
    const { specs, loading: specsLoading } = useSpecs();
    const [selectedSpecId, setSelectedSpecId] = useState('');
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [stepDefs, setStepDefs] = useState<StepDefinitionsOutput | null>(null);
    const [copied, setCopied] = useState(false);

    // Options
    const [language, setLanguage] = useState<'typescript' | 'java'>('typescript');

    const handleGenerate = async () => {
        if (!selectedSpecId) return;

        setGenerating(true);
        setError(null);
        setStepDefs(null);

        try {
            const response = await testgenApi.generateStepDefinitions({
                specId: selectedSpecId,
                options: { language }
            });
            setStepDefs(response.stepDefinitions);
        } catch (err: any) {
            setError(err.message || 'Failed to generate step definitions');
        } finally {
            setGenerating(false);
        }
    };

    const handleCopy = async () => {
        if (!stepDefs) return;
        await navigator.clipboard.writeText(stepDefs.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        if (!stepDefs) return;
        const blob = new Blob([stepDefs.content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = stepDefs.filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Form */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                        <Code2 className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">Step Definitions</h2>
                        <p className="text-sm text-slate-500">Generate Cucumber step definitions</p>
                    </div>
                </div>

                {/* Spec Selection */}
                <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700">
                        Select Specification
                    </label>
                    <select
                        value={selectedSpecId}
                        onChange={(e) => setSelectedSpecId(e.target.value)}
                        className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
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

                {/* Language Selection */}
                {selectedSpecId && (
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-slate-700">
                            Target Language
                        </label>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setLanguage('typescript')}
                                className={`flex-1 px-4 py-3 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 ${language === 'typescript'
                                        ? 'bg-blue-100 text-blue-700 ring-2 ring-blue-500'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                <span className="text-lg">🟦</span>
                                TypeScript
                            </button>
                            <button
                                onClick={() => setLanguage('java')}
                                className={`flex-1 px-4 py-3 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 ${language === 'java'
                                        ? 'bg-orange-100 text-orange-700 ring-2 ring-orange-500'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                <span className="text-lg">☕</span>
                                Java
                            </button>
                        </div>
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
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-medium rounded-lg hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                    {generating ? (
                        <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Generating Step Definitions...
                        </>
                    ) : (
                        <>
                            <Code2 className="h-5 w-5" />
                            Generate Step Definitions
                        </>
                    )}
                </button>

                {/* Info */}
                {stepDefs && (
                    <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-blue-700 font-medium">{stepDefs.filename}</span>
                            <span className="text-blue-600">{stepDefs.stepCount} steps</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Right: Code Viewer */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {stepDefs ? (
                    <div className="relative h-full">
                        {/* Header */}
                        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                            <span className="text-sm font-medium text-slate-700">
                                {stepDefs.filename}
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
                            <code>{stepDefs.content}</code>
                        </pre>
                    </div>
                ) : (
                    <div className="flex items-center justify-center h-[400px] text-slate-400">
                        <div className="text-center">
                            <Code2 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                            <p>Select a spec and generate step definitions</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
