import { useState } from 'react';
import { ChevronDown, ChevronRight, CheckCircle, XCircle, AlertCircle, Eye } from 'lucide-react';
import MethodBadge from '@/components/common/MethodBadge';
import { ResponseViewerModal } from './ResponseViewerModal';

interface TestResultCardProps {
    result: any; // Use any to handle flexible backend response
}

const statusConfig = {
    passed: { icon: CheckCircle, color: 'text-green-500', bg: 'bg-green-50 dark:bg-green-900/20' },
    failed: { icon: XCircle, color: 'text-red-500', bg: 'bg-red-50 dark:bg-red-900/20' },
    error: { icon: AlertCircle, color: 'text-amber-500', bg: 'bg-amber-50 dark:bg-amber-900/20' },
    skipped: { icon: AlertCircle, color: 'text-slate-500', bg: 'bg-slate-50 dark:bg-slate-800' },
};

const testTypeLabels: Record<string, { label: string; className: string }> = {
    happy: { label: 'Happy path', className: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300' },
    validation: { label: 'Validation', className: 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300' },
    auth: { label: 'Auth', className: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300' },
};

/** Show just the path (not the whole base URL) so rows stay readable. */
function displayPath(url: string): string {
    try {
        const u = new URL(url);
        return decodeURIComponent(u.pathname) + (u.search || '');
    } catch {
        return url;
    }
}

export default function TestResultCard({ result }: TestResultCardProps) {
    const [isExpanded, setIsExpanded] = useState(false);
    const [showResponseModal, setShowResponseModal] = useState(false);

    // Handle backend format: { passed: boolean } vs frontend format: { status: 'passed'|'failed' }
    let status: 'passed' | 'failed' | 'error' | 'skipped' = 'passed';
    if (result.status) {
        status = result.status;
    } else if (typeof result.passed === 'boolean') {
        status = result.passed ? 'passed' : (result.error ? 'error' : 'failed');
    }

    const config = statusConfig[status] || statusConfig.passed;
    const StatusIcon = config.icon;

    // Extract method from request or operationId
    const method = result.method || result.request?.method || 'GET';
    const path = result.path || result.request?.url || result.operationId || 'unknown';
    const shortPath = displayPath(path);
    const duration = result.duration ?? result.durationMs ?? 0;
    const statusCode = result.statusCode ?? result.response?.status;
    const testType = String(result.testId || '').split('_').pop() || '';
    const typeInfo = testTypeLabels[testType];

    return (
        <div className={`rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden ${config.bg}`}>
            {/* Header */}
            <button
                onClick={() => setIsExpanded(!isExpanded)}
                aria-expanded={isExpanded}
                className="w-full flex items-center gap-2.5 p-3 text-left hover:bg-white/50 dark:hover:bg-white/5 transition-colors"
                title={`${result.operationId || ''} — ${path}`}
            >
                {isExpanded ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />
                ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <StatusIcon className={`h-5 w-5 shrink-0 ${config.color}`} />
                <MethodBadge method={method} />
                <span className="flex-1 min-w-0 font-mono text-sm truncate text-slate-800 dark:text-slate-100">
                    {shortPath}
                </span>
                {typeInfo && (
                    <span className={`hidden sm:inline shrink-0 text-[11px] font-medium px-1.5 py-0.5 rounded ${typeInfo.className}`}>
                        {typeInfo.label}
                    </span>
                )}
                {statusCode !== undefined && (
                    <span
                        className={`shrink-0 font-mono text-xs font-semibold ${
                            status === 'passed' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'
                        }`}
                    >
                        {statusCode}
                    </span>
                )}
                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{duration}ms</span>
            </button>

            {/* Expanded Content */}
            {isExpanded && (
                <div className="border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-4">
                    {/* Why it failed */}
                    {status === 'failed' && result.expectedStatusCodes && (
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            Expected status {result.expectedStatusCodes.join(' / ')}, got{' '}
                            <span className="font-semibold">{statusCode}</span>
                        </p>
                    )}

                    {/* Error Message */}
                    {result.error && (
                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                            <p className="text-sm text-red-700">{result.error}</p>
                        </div>
                    )}

                    {/* Request */}
                    {result.request && (
                        <div>
                            <h4 className="text-sm font-medium text-slate-900 mb-2">Request</h4>
                            <div className="bg-slate-900 rounded-lg p-3 text-xs font-mono text-slate-300 overflow-x-auto">
                                <div className="text-blue-400">{result.request.method} {result.request.url}</div>
                                {result.request.headers && Object.keys(result.request.headers).length > 0 && (
                                    <div className="mt-2 text-slate-500">
                                        {Object.entries(result.request.headers).map(([k, v]) => (
                                            <div key={k}>{k}: {String(v)}</div>
                                        ))}
                                    </div>
                                )}
                                {result.request.body && (
                                    <pre className="mt-2 text-green-400">
                                        {typeof result.request.body === 'string'
                                            ? result.request.body
                                            : JSON.stringify(result.request.body, null, 2)}
                                    </pre>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Response */}
                    {result.response && (
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <h4 className="text-sm font-medium text-slate-900">Response</h4>
                                <button
                                    onClick={() => setShowResponseModal(true)}
                                    className="flex items-center gap-2 px-3 py-1.5 text-sm text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                                >
                                    <Eye className="w-4 h-4" />
                                    <span>View Full Response</span>
                                </button>
                            </div>
                            <div className="bg-slate-900 rounded-lg p-3 text-xs font-mono text-slate-300 overflow-x-auto">
                                <div className={result.response.status >= 400 ? 'text-red-400' : 'text-green-400'}>
                                    {result.response.status} {result.response.statusText}
                                </div>
                                {result.response.body && (
                                    <pre className="mt-2 text-slate-400 max-h-48 overflow-y-auto">
                                        {typeof result.response.body === 'string'
                                            ? result.response.body
                                            : JSON.stringify(result.response.body, null, 2)}
                                    </pre>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* Response Viewer Modal */}
            {showResponseModal && result.response && (
                <ResponseViewerModal
                    response={result.response}
                    operationInfo={{
                        method: method,
                        path: path
                    }}
                    onClose={() => setShowResponseModal(false)}
                />
            )}
        </div>
    );
}
