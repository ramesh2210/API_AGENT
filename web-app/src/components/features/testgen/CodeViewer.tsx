import { useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Download, Check, FileCode, Code2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface CodeViewerProps {
    code: string;
    metadata?: {
        fileName: string;
        testCount: number;
        operationCount: number;
        describeBlocks: number;
    } | null;
    loading?: boolean;
}

export default function CodeViewer({ code, metadata, loading = false }: CodeViewerProps) {
    const [copied, setCopied] = useState(false);
    const [language, setLanguage] = useState<'javascript' | 'typescript'>('javascript');

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            toast.success('Copied to clipboard!');
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            toast.error('Failed to copy');
        }
    };

    const handleDownload = () => {
        const extension = language === 'typescript' ? '.test.ts' : '.test.js';
        const fileName = metadata?.fileName?.replace(/\.\w+$/, extension) || `api-tests${extension}`;

        const blob = new Blob([code], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = fileName;
        link.click();
        URL.revokeObjectURL(url);
        toast.success(`Downloaded ${fileName}`);
    };

    if (loading) {
        return (
            <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden h-full min-h-[400px]">
                <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700">
                    <div className="h-4 w-32 bg-slate-700 rounded animate-pulse" />
                    <div className="h-8 w-24 bg-slate-700 rounded animate-pulse" />
                </div>
                <div className="p-4 space-y-2">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                        <div key={i} className="h-4 bg-slate-800 rounded animate-pulse" style={{ width: `${50 + Math.random() * 50}%` }} />
                    ))}
                </div>
            </div>
        );
    }

    if (!code) {
        return (
            <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden h-full min-h-[400px] flex items-center justify-center">
                <div className="text-center p-8">
                    <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Code2 className="h-8 w-8 text-slate-500" />
                    </div>
                    <h3 className="text-lg font-medium text-slate-300">No Code Generated</h3>
                    <p className="text-slate-500 mt-2 max-w-xs">
                        Select a spec and options, then click "Generate Tests" to create your test code
                    </p>
                </div>
            </div>
        );
    }

    return (
        <div className="bg-slate-900 rounded-xl border border-slate-700 overflow-hidden h-full flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 bg-slate-800 border-b border-slate-700">
                <div className="flex items-center gap-3">
                    <FileCode className="h-5 w-5 text-violet-400" />
                    <span className="text-slate-300 font-medium">
                        {metadata?.fileName || 'api-tests.test.js'}
                    </span>
                    {metadata && (
                        <span className="text-xs text-slate-500">
                            {metadata.testCount} tests • {metadata.operationCount} operations
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {/* Language toggle */}
                    <div className="flex border border-slate-600 rounded overflow-hidden">
                        <button
                            onClick={() => setLanguage('javascript')}
                            className={`px-2 py-1 text-xs transition-colors ${language === 'javascript'
                                    ? 'bg-violet-600 text-white'
                                    : 'bg-slate-700 text-slate-400 hover:text-white'
                                }`}
                        >
                            JS
                        </button>
                        <button
                            onClick={() => setLanguage('typescript')}
                            className={`px-2 py-1 text-xs transition-colors ${language === 'typescript'
                                    ? 'bg-violet-600 text-white'
                                    : 'bg-slate-700 text-slate-400 hover:text-white'
                                }`}
                        >
                            TS
                        </button>
                    </div>

                    {/* Copy button */}
                    <button
                        onClick={handleCopy}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-700 text-slate-300 rounded hover:bg-slate-600 transition-colors"
                    >
                        {copied ? (
                            <>
                                <Check className="h-4 w-4 text-green-400" />
                                <span className="text-xs">Copied</span>
                            </>
                        ) : (
                            <>
                                <Copy className="h-4 w-4" />
                                <span className="text-xs">Copy</span>
                            </>
                        )}
                    </button>

                    {/* Download button */}
                    <button
                        onClick={handleDownload}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 text-white rounded hover:bg-violet-700 transition-colors"
                    >
                        <Download className="h-4 w-4" />
                        <span className="text-xs">Download</span>
                    </button>
                </div>
            </div>

            {/* Code viewer */}
            <div className="flex-1 overflow-auto">
                <SyntaxHighlighter
                    language={language}
                    style={vscDarkPlus}
                    showLineNumbers
                    customStyle={{
                        margin: 0,
                        padding: '1rem',
                        background: 'transparent',
                        fontSize: '13px',
                        minHeight: '100%',
                    }}
                    lineNumberStyle={{
                        color: '#4b5563',
                        minWidth: '3em',
                    }}
                >
                    {code}
                </SyntaxHighlighter>
            </div>
        </div>
    );
}
