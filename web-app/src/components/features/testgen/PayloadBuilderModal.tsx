import { useState, useEffect } from 'react';
import { X, Wand2, Loader2, Copy, Check, Sparkles, FileCode } from 'lucide-react';
import { usePayloadBuilder } from '@/hooks/use-testgen';
import toast from 'react-hot-toast';

interface PayloadBuilderModalProps {
    isOpen: boolean;
    onClose: () => void;
    specId: string;
    operation: {
        operationId: string;
        method: string;
        path: string;
        summary?: string;
    };
    onUsePayload?: (payload: any, pathParams?: Record<string, string>, queryParams?: Record<string, string>) => void;
}

export default function PayloadBuilderModal({
    isOpen,
    onClose,
    specId,
    operation,
    onUsePayload,
}: PayloadBuilderModalProps) {
    const { payloadResult, buildingPayload, error, buildPayload, clearPayload, clearError } = usePayloadBuilder();

    const [mode, setMode] = useState<'schema-only' | 'schema-with-llm'>('schema-only');
    const [hints, setHints] = useState({
        locale: 'US',
        domain: '',
        context: '',
    });
    const [editedPayload, setEditedPayload] = useState('');
    const [copied, setCopied] = useState(false);
    const [jsonError, setJsonError] = useState<string | null>(null);

    // Reset state when opening
    useEffect(() => {
        if (isOpen) {
            clearPayload();
            clearError();
            setEditedPayload('');
            setJsonError(null);
        }
    }, [isOpen]);

    // Update edited payload when result comes in
    useEffect(() => {
        if (payloadResult?.payload !== undefined) {
            // For GET requests with null payload, show a helpful message
            if (payloadResult.payload === null) {
                setEditedPayload('// No request body for GET/DELETE requests\n// Check Path Parameters and Query Parameters below');
            } else {
                setEditedPayload(JSON.stringify(payloadResult.payload, null, 2));
            }
        }
    }, [payloadResult]);

    const hasPathParams = payloadResult?.pathParams && Object.keys(payloadResult.pathParams).length > 0;
    const hasQueryParams = payloadResult?.queryParams && Object.keys(payloadResult.queryParams).length > 0;
    const isGetOrDelete = operation.method === 'GET' || operation.method === 'DELETE' || operation.method === 'HEAD';

    const handleGenerate = async () => {
        console.log('Building payload with:', {
            specId,
            operationId: operation.operationId,
            mode,
            hints: mode === 'schema-with-llm' ? hints : undefined,
        });
        const result = await buildPayload({
            specId,
            operationId: operation.operationId,
            mode,
            hints: mode === 'schema-with-llm' ? hints : undefined,
        });
        console.log('Build payload result:', result);
    };

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(editedPayload);
            setCopied(true);
            toast.success('Copied to clipboard!');
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            toast.error('Failed to copy');
        }
    };

    const handleFormat = () => {
        try {
            const parsed = JSON.parse(editedPayload);
            setEditedPayload(JSON.stringify(parsed, null, 2));
            setJsonError(null);
        } catch (err) {
            setJsonError('Invalid JSON');
        }
    };

    const handleUsePayload = () => {
        try {
            // For GET/DELETE requests, payload is null - just use pathParams and queryParams
            if (isGetOrDelete || payloadResult?.payload === null) {
                onUsePayload?.(null, payloadResult?.pathParams, payloadResult?.queryParams);
                toast.success('Parameters applied!');
                onClose();
                return;
            }

            const parsed = JSON.parse(editedPayload);
            onUsePayload?.(parsed, payloadResult?.pathParams, payloadResult?.queryParams);
            toast.success('Payload applied!');
            onClose();
        } catch (err) {
            setJsonError('Invalid JSON - cannot use');
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
                            <Wand2 className="h-5 w-5 text-white" />
                        </div>
                        <div>
                            <h2 className="text-lg font-semibold text-slate-900">Payload Builder</h2>
                            <p className="text-sm text-slate-500">Generate request payload</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                        <X className="h-5 w-5 text-slate-500" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Operation Info */}
                    <div className="p-4 bg-slate-50 rounded-lg">
                        <div className="flex items-center gap-3">
                            <span className={`px-2.5 py-1 text-xs font-bold rounded ${operation.method === 'GET' ? 'bg-blue-100 text-blue-700' :
                                    operation.method === 'POST' ? 'bg-green-100 text-green-700' :
                                        operation.method === 'PUT' ? 'bg-yellow-100 text-yellow-700' :
                                            operation.method === 'DELETE' ? 'bg-red-100 text-red-700' :
                                                'bg-slate-100 text-slate-700'
                                }`}>
                                {operation.method}
                            </span>
                            <span className="font-mono text-sm text-slate-700">{operation.path}</span>
                        </div>
                        {operation.summary && (
                            <p className="text-sm text-slate-500 mt-2">{operation.summary}</p>
                        )}
                    </div>

                    {/* Mode Selection */}
                    <div className="space-y-3">
                        <label className="block text-sm font-medium text-slate-700">
                            Generation Mode
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => setMode('schema-only')}
                                className={`p-4 border rounded-lg text-left transition-all ${mode === 'schema-only'
                                        ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-200'
                                        : 'border-slate-200 hover:border-slate-300'
                                    }`}
                            >
                                <FileCode className={`h-5 w-5 mb-2 ${mode === 'schema-only' ? 'text-violet-600' : 'text-slate-400'}`} />
                                <p className="font-medium text-slate-900">Schema Only</p>
                                <p className="text-xs text-slate-500 mt-1">Use examples from spec</p>
                            </button>
                            <button
                                onClick={() => setMode('schema-with-llm')}
                                className={`p-4 border rounded-lg text-left transition-all ${mode === 'schema-with-llm'
                                        ? 'border-violet-500 bg-violet-50 ring-2 ring-violet-200'
                                        : 'border-slate-200 hover:border-slate-300'
                                    }`}
                            >
                                <Sparkles className={`h-5 w-5 mb-2 ${mode === 'schema-with-llm' ? 'text-violet-600' : 'text-slate-400'}`} />
                                <p className="font-medium text-slate-900">Schema + AI</p>
                                <p className="text-xs text-slate-500 mt-1">AI-enhanced fields</p>
                            </button>
                        </div>
                    </div>

                    {/* Hints (for LLM mode) */}
                    {mode === 'schema-with-llm' && (
                        <div className="space-y-3 p-4 bg-violet-50 rounded-lg border border-violet-200">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-600 mb-1">
                                        Locale
                                    </label>
                                    <input
                                        type="text"
                                        value={hints.locale}
                                        onChange={(e) => setHints({ ...hints, locale: e.target.value })}
                                        placeholder="e.g., US, IN, FR"
                                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-600 mb-1">
                                        Domain
                                    </label>
                                    <input
                                        type="text"
                                        value={hints.domain}
                                        onChange={(e) => setHints({ ...hints, domain: e.target.value })}
                                        placeholder="e.g., banking, e-commerce"
                                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">
                                    Additional Context
                                </label>
                                <textarea
                                    value={hints.context}
                                    onChange={(e) => setHints({ ...hints, context: e.target.value })}
                                    placeholder="Any additional context for AI..."
                                    rows={2}
                                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-500 focus:border-violet-500 resize-none"
                                />
                            </div>
                        </div>
                    )}

                    {/* Generate Button */}
                    <button
                        onClick={handleGenerate}
                        disabled={buildingPayload}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-amber-500 to-orange-600 text-white font-medium rounded-lg hover:from-amber-600 hover:to-orange-700 disabled:opacity-50 transition-all"
                    >
                        {buildingPayload ? (
                            <>
                                <Loader2 className="h-5 w-5 animate-spin" />
                                Generating Payload...
                            </>
                        ) : (
                            <>
                                <Wand2 className="h-5 w-5" />
                                Generate Payload
                            </>
                        )}
                    </button>

                    {/* Error */}
                    {error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                            {error}
                        </div>
                    )}

                    {/* Path Parameters */}
                    {hasPathParams && (
                        <div className="space-y-3">
                            <label className="block text-sm font-medium text-slate-700">
                                Path Parameters
                                <span className="ml-2 text-xs font-normal text-slate-500">(AI-suggested)</span>
                            </label>
                            <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg space-y-2">
                                {Object.entries(payloadResult!.pathParams!).map(([key, value]) => (
                                    <div key={key} className="flex items-center gap-3">
                                        <span className="text-sm font-mono font-medium text-purple-900 min-w-[120px]">
                                            {key}:
                                        </span>
                                        <code className="flex-1 px-3 py-1.5 bg-white border border-purple-300 rounded text-sm font-mono text-slate-700">
                                            {value}
                                        </code>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Query Parameters */}
                    {hasQueryParams && (
                        <div className="space-y-3">
                            <label className="block text-sm font-medium text-slate-700">
                                Query Parameters
                                <span className="ml-2 text-xs font-normal text-slate-500">(AI-suggested)</span>
                            </label>
                            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-2">
                                {Object.entries(payloadResult!.queryParams!).map(([key, value]) => (
                                    <div key={key} className="flex items-center gap-3">
                                        <span className="text-sm font-mono font-medium text-blue-900 min-w-[120px]">
                                            {key}:
                                        </span>
                                        <code className="flex-1 px-3 py-1.5 bg-white border border-blue-300 rounded text-sm font-mono text-slate-700">
                                            {String(value)}
                                        </code>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Generated Payload Editor */}
                    {editedPayload && !isGetOrDelete && (
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="block text-sm font-medium text-slate-700">
                                    Request Body
                                    {payloadResult?.source && (
                                        <span className="ml-2 text-xs font-normal text-slate-500">
                                            ({payloadResult.source.type})
                                        </span>
                                    )}
                                </label>
                                <div className="flex gap-2">
                                    <button
                                        onClick={handleFormat}
                                        className="text-xs text-slate-600 hover:text-slate-900"
                                    >
                                        Format
                                    </button>
                                    <button
                                        onClick={handleCopy}
                                        className="flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900"
                                    >
                                        {copied ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                                        {copied ? 'Copied' : 'Copy'}
                                    </button>
                                </div>
                            </div>
                            <textarea
                                value={editedPayload}
                                onChange={(e) => {
                                    setEditedPayload(e.target.value);
                                    setJsonError(null);
                                }}
                                className={`w-full h-48 px-4 py-3 font-mono text-sm bg-slate-900 text-green-400 rounded-lg border-2 ${jsonError ? 'border-red-500' : 'border-slate-700'
                                    } focus:outline-none focus:border-violet-500 resize-none`}
                            />
                            {jsonError && (
                                <p className="text-xs text-red-500">{jsonError}</p>
                            )}
                        </div>
                    )}
                </div>

                {/* Footer */}
                {editedPayload && (
                    <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleUsePayload}
                            className="px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors"
                        >
                            Use This Payload
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
