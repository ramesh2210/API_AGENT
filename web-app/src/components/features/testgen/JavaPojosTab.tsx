import { useState, useEffect } from 'react';
import { Loader2, Coffee, Download, Copy, Check } from 'lucide-react';
import { useSpecs } from '@/hooks/use-specs';
import { testgenApi } from '@/lib/api/testgen.api';

export default function JavaPojosTab() {
    const { specs, loading: specsLoading } = useSpecs();
    const [selectedSpecId, setSelectedSpecId] = useState('');
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [pojos, setPojos] = useState<Record<string, string>>({});
    const [testCode, setTestCode] = useState('');
    const [selectedPojo, setSelectedPojo] = useState<string | null>(null);
    const [copied, setCopied] = useState(false);

    const handleGenerate = async () => {
        if (!selectedSpecId) return;

        setGenerating(true);
        setError(null);
        setPojos({});
        setTestCode('');
        setSelectedPojo(null);

        try {
            const response = await testgenApi.generateJavaPojos({
                specId: selectedSpecId,
                selection: { mode: 'full' }
            });
            setPojos(response.pojos);
            setTestCode(response.testCode);
        } catch (err: any) {
            setError(err.message || 'Failed to generate Java POJOs');
        } finally {
            setGenerating(false);
        }
    };

    const getDisplayCode = () => {
        if (selectedPojo && pojos[selectedPojo]) {
            return pojos[selectedPojo];
        }
        return testCode;
    };

    const handleCopy = async () => {
        await navigator.clipboard.writeText(getDisplayCode());
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleDownload = () => {
        const content = getDisplayCode();
        const filename = selectedPojo ? `${selectedPojo}.java` : 'ApiTest.java';
        const blob = new Blob([content], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    };

    const pojoNames = Object.keys(pojos);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Form */}
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-sm transition-colors">
                <div className="flex items-center gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-md">
                        <Coffee className="h-5 w-5 text-white" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">Java POJOs</h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400">Generate RestAssured + Lombok POJOs</p>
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
                        className="w-full px-4 py-2.5 border border-slate-300 dark:border-slate-700 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 transition-colors"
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

                {/* Error */}
                {error && (
                    <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-700 dark:text-red-400 text-sm">
                        {error}
                    </div>
                )}

                {/* Generate Button */}
                <button
                    onClick={handleGenerate}
                    disabled={!selectedSpecId || generating}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-orange-600 to-red-600 text-white font-medium rounded-lg hover:from-orange-700 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md active:scale-[0.98]"
                >
                    {generating ? (
                        <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Generating Java POJOs...
                        </>
                    ) : (
                        <>
                            <Coffee className="h-5 w-5" />
                            Generate Java POJOs
                        </>
                    )}
                </button>

                {/* POJO List */}
                {pojoNames.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-sm font-medium text-slate-700">Generated {pojoNames.length} POJOs:</p>
                        <div className="flex flex-wrap gap-2">
                            <button
                                onClick={() => setSelectedPojo(null)}
                                className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${selectedPojo === null
                                    ? 'bg-orange-100 text-orange-700'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                Test Code
                            </button>
                            {pojoNames.map((name) => (
                                <button
                                    key={name}
                                    onClick={() => setSelectedPojo(name)}
                                    className={`px-3 py-1.5 text-sm rounded-lg transition-colors ${selectedPojo === name
                                        ? 'bg-orange-100 text-orange-700'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                        }`}
                                >
                                    {name}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Dependencies */}
                {pojoNames.length > 0 && (
                    <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
                        <p className="text-sm font-medium text-orange-700 mb-2">Maven Dependencies:</p>
                        <pre className="text-xs text-orange-600 whitespace-pre-wrap">
                            {`io.rest-assured:rest-assured:5.3.0
org.testng:testng:7.7.1
com.fasterxml.jackson.core:jackson-databind:2.15.0
org.projectlombok:lombok:1.18.30`}
                        </pre>
                    </div>
                )}
            </div>

            {/* Right: Code Viewer */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                {(testCode || pojoNames.length > 0) ? (
                    <div className="relative h-full">
                        {/* Header */}
                        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
                            <span className="text-sm font-medium text-slate-700">
                                {selectedPojo ? `${selectedPojo}.java` : 'ApiTest.java'}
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
                            <Coffee className="h-12 w-12 mx-auto mb-3 opacity-50" />
                            <p>Select a spec and generate Java POJOs</p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
