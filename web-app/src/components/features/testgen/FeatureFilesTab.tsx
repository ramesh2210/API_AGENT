import { useState, useEffect } from 'react';
import { Loader2, FileText, Download, Copy, Check } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import { testgenApi } from '@/lib/api/testgen.api';
import type { FeatureFileOutput } from '@/types/testgen.types';

export default function FeatureFilesTab() {
    const { specs, loading: specsLoading } = useSpecs();
    const [selectedSpecId, setSelectedSpecId] = useState('');
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [features, setFeatures] = useState<FeatureFileOutput[]>([]);
    const [selectedFeature, setSelectedFeature] = useState<FeatureFileOutput | null>(null);
    const [copied, setCopied] = useState(false);

    // Options
    const [groupBy, setGroupBy] = useState<'tag' | 'path' | 'operation'>('tag');

    const handleGenerate = async () => {
        if (!selectedSpecId) return;

        setGenerating(true);
        setError(null);
        setFeatures([]);
        setSelectedFeature(null);

        try {
            const response = await testgenApi.generateFeatureFiles({
                specId: selectedSpecId,
                options: { groupBy }
            });
            setFeatures(response.features);
            if (response.features.length > 0) {
                setSelectedFeature(response.features[0]);
            }
        } catch (err: any) {
            setError(err.message || 'Failed to generate feature files');
        } finally {
            setGenerating(false);
        }
    };

    const handleCopy = async () => {
        if (!selectedFeature) return;
        await navigator.clipboard.writeText(selectedFeature.content);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        if (!selectedFeature) return;
        const blob = new Blob([selectedFeature.content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = selectedFeature.filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="space-y-6">
            {/* Form Section */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-center gap-3 pb-4 border-b border-slate-200">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
                        <FileText className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900">Feature Files</h2>
                        <p className="text-sm text-slate-500">Generate Gherkin feature files from your spec</p>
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
                        className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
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

                {/* Group By Option */}
                {selectedSpecId && (
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-slate-700">
                            Group Features By
                        </label>
                        <div className="flex gap-2">
                            {(['tag', 'path', 'operation'] as const).map((option) => (
                                <button
                                    key={option}
                                    onClick={() => setGroupBy(option)}
                                    className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${groupBy === option
                                            ? 'bg-emerald-100 text-emerald-700 border-2 border-emerald-500'
                                            : 'bg-slate-100 text-slate-600 border-2 border-transparent hover:bg-slate-200'
                                        }`}
                                >
                                    {option.charAt(0).toUpperCase() + option.slice(1)}
                                </button>
                            ))}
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
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-medium rounded-lg hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                    {generating ? (
                        <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Generating Feature Files...
                        </>
                    ) : (
                        <>
                            <FileText className="h-5 w-5" />
                            Generate Feature Files
                        </>
                    )}
                </button>
            </div>

            {/* Results Section */}
            {features.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                    {/* Feature file tabs */}
                    <div className="flex border-b border-slate-200 overflow-x-auto">
                        {features.map((feature) => (
                            <button
                                key={feature.filename}
                                onClick={() => setSelectedFeature(feature)}
                                className={`px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors ${selectedFeature?.filename === feature.filename
                                        ? 'bg-emerald-50 text-emerald-700 border-b-2 border-emerald-500'
                                        : 'text-slate-600 hover:bg-slate-50'
                                    }`}
                            >
                                {feature.filename}
                                <span className="ml-2 px-1.5 py-0.5 text-xs bg-slate-100 rounded">
                                    {feature.scenarioCount}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Code viewer */}
                    {selectedFeature && (
                        <div className="relative">
                            {/* Actions */}
                            <div className="absolute top-2 right-2 flex gap-2 z-10">
                                <button
                                    onClick={handleCopy}
                                    className="p-2 bg-white/80 hover:bg-white rounded-lg shadow-sm border border-slate-200"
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
                                    className="p-2 bg-white/80 hover:bg-white rounded-lg shadow-sm border border-slate-200"
                                    title="Download file"
                                >
                                    <Download className="h-4 w-4 text-slate-600" />
                                </button>
                            </div>

                            {/* Code */}
                            <pre className="p-4 bg-slate-900 text-slate-100 text-sm overflow-x-auto max-h-[500px] overflow-y-auto">
                                <code>{selectedFeature.content}</code>
                            </pre>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
