import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ArrowLeft,
    Download,
    RotateCw,
    Clock,
    CheckCircle,
    XCircle,
    AlertCircle,
    Calendar,
} from 'lucide-react';
import { executionApi } from '@/lib/api/execution.api';
import TestResultCard from '@/components/features/execution/TestResultCard';
import AggregatesView from '@/components/features/reports/AggregatesView';
import { exportToJSON, exportToCSV, formatRunResultsForCSV } from '@/lib/utils/export';
import type { RunAggregates, AggregateRow } from '@/types/report.types';

interface RunDetails {
    runId: string;
    specId: string;
    envName: string;
    total: number;
    passed: number;
    failed: number;
    errors: number;
    startedAt: string;
    finishedAt?: string;
    results: any[];
    aggregates?: any;
}

export default function RunReportPage() {
    const { runId } = useParams<{ runId: string }>();
    const navigate = useNavigate();
    const [run, setRun] = useState<RunDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'results' | 'aggregates'>('results');
    const [resultFilter, setResultFilter] = useState<'all' | 'passed' | 'failed'>('all');

    useEffect(() => {
        if (runId) {
            fetchRun(runId);
        }
    }, [runId]);

    const fetchRun = async (id: string) => {
        setLoading(true);
        setError(null);
        try {
            const data = await executionApi.getStatus(id);
            setRun(data as any);
        } catch (err: any) {
            setError(err.message || 'Failed to load run report');
        } finally {
            setLoading(false);
        }
    };

    const handleRetryFailed = async () => {
        if (!runId) return;
        try {
            await executionApi.retryFailed(runId);
            fetchRun(runId);
        } catch (err: any) {
            setError(err.message || 'Failed to retry tests');
        }
    };

    const handleExportJSON = () => {
        if (run) {
            exportToJSON(run, `run-report-${run.runId}`);
        }
    };

    const handleExportCSV = () => {
        if (run && run.results) {
            exportToCSV(formatRunResultsForCSV(run.results), `run-results-${run.runId}`);
        }
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const formatDuration = (start: string, end?: string) => {
        if (!end) return 'Running...';
        const ms = new Date(end).getTime() - new Date(start).getTime();
        if (ms < 1000) return `${ms}ms`;
        if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
        return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
    };

    // Calculate aggregates from results
    const calculateAggregates = (results: any[]): RunAggregates => {
        const byMethod: Record<string, AggregateRow> = {};
        const byPath: Record<string, AggregateRow> = {};

        for (const result of results) {
            const method = result.request?.method || 'GET';
            const path = result.request?.url || result.operationId || 'unknown';
            const passed = result.passed ? 1 : 0;
            const failed = !result.passed && !result.error ? 1 : 0;
            const errors = result.error ? 1 : 0;

            // By Method
            if (!byMethod[method]) {
                byMethod[method] = { name: method, total: 0, passed: 0, failed: 0, errors: 0, successRate: 0 };
            }
            byMethod[method].total += 1;
            byMethod[method].passed += passed;
            byMethod[method].failed += failed;
            byMethod[method].errors += errors;

            // By Path
            if (!byPath[path]) {
                byPath[path] = { name: path, total: 0, passed: 0, failed: 0, errors: 0, successRate: 0 };
            }
            byPath[path].total += 1;
            byPath[path].passed += passed;
            byPath[path].failed += failed;
            byPath[path].errors += errors;
        }

        // Calculate success rates
        const calcRate = (r: AggregateRow) => {
            r.successRate = r.total > 0 ? Math.round((r.passed / r.total) * 100) : 0;
            return r;
        };

        return {
            byTag: [], // Would need tag info from backend
            byMethod: Object.values(byMethod).map(calcRate),
            byPath: Object.values(byPath).map(calcRate),
        };
    };

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="h-8 w-48 bg-slate-200 rounded animate-pulse" />
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-24 bg-slate-100 rounded-xl animate-pulse" />
                    ))}
                </div>
                <div className="h-96 bg-slate-100 rounded-xl animate-pulse" />
            </div>
        );
    }

    if (error || !run) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-900">Failed to load report</h3>
                <p className="text-slate-500 mt-2">{error || 'Run not found'}</p>
                <button
                    onClick={() => navigate('/reports')}
                    className="mt-4 px-4 py-2 text-blue-600 hover:text-blue-700"
                >
                    ← Back to Reports
                </button>
            </div>
        );
    }

    const successRate = run.total > 0 ? Math.round((run.passed / run.total) * 100) : 0;
    const filteredResults = run.results?.filter(r => {
        if (resultFilter === 'all') return true;
        if (resultFilter === 'passed') return r.passed;
        if (resultFilter === 'failed') return !r.passed;
        return true;
    }) || [];

    const aggregates = calculateAggregates(run.results || []);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/reports')}
                        className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
                    >
                        <ArrowLeft className="h-5 w-5 text-slate-600" />
                    </button>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-900">Run Report</h2>
                        <p className="text-slate-500 text-sm font-mono">{run.runId}</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {run.failed > 0 && (
                        <button
                            onClick={handleRetryFailed}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 transition-colors"
                        >
                            <RotateCw className="h-4 w-4" />
                            Retry Failed
                        </button>
                    )}
                    <div className="relative group">
                        <button className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors">
                            <Download className="h-4 w-4" />
                            Export
                        </button>
                        <div className="absolute right-0 mt-1 w-40 bg-white border border-slate-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-10">
                            <button
                                onClick={handleExportJSON}
                                className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                            >
                                Export as JSON
                            </button>
                            <button
                                onClick={handleExportCSV}
                                className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
                            >
                                Export as CSV
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Meta info */}
            <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                <div className="flex items-center gap-1.5">
                    <Calendar className="h-4 w-4" />
                    {formatDate(run.startedAt)}
                </div>
                <div className="flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    {formatDuration(run.startedAt, run.finishedAt)}
                </div>
                <div className="px-2 py-0.5 bg-slate-100 rounded text-slate-700">
                    {run.envName}
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 text-center">
                    <p className="text-3xl font-bold text-slate-900">{run.total}</p>
                    <p className="text-sm text-slate-500">Total</p>
                </div>
                <div className="bg-green-50 rounded-xl border border-green-200 p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                        <CheckCircle className="h-5 w-5 text-green-500" />
                        <p className="text-3xl font-bold text-green-600">{run.passed}</p>
                    </div>
                    <p className="text-sm text-green-600">Passed</p>
                </div>
                <div className="bg-red-50 rounded-xl border border-red-200 p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                        <XCircle className="h-5 w-5 text-red-500" />
                        <p className="text-3xl font-bold text-red-600">{run.failed}</p>
                    </div>
                    <p className="text-sm text-red-600">Failed</p>
                </div>
                <div className="bg-amber-50 rounded-xl border border-amber-200 p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                        <AlertCircle className="h-5 w-5 text-amber-500" />
                        <p className="text-3xl font-bold text-amber-600">{run.errors}</p>
                    </div>
                    <p className="text-sm text-amber-600">Errors</p>
                </div>
                <div className={`rounded-xl border p-4 text-center ${successRate >= 90 ? 'bg-green-50 border-green-200' :
                    successRate >= 70 ? 'bg-yellow-50 border-yellow-200' :
                        'bg-red-50 border-red-200'
                    }`}>
                    <p className={`text-3xl font-bold ${successRate >= 90 ? 'text-green-600' :
                        successRate >= 70 ? 'text-yellow-600' :
                            'text-red-600'
                        }`}>{successRate}%</p>
                    <p className="text-sm text-slate-600">Success Rate</p>
                </div>
            </div>

            {/* Tabs */}
            <div className="border-b border-slate-200">
                <div className="flex gap-4">
                    <button
                        onClick={() => setActiveTab('results')}
                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'results'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        Test Results ({run.results?.length || 0})
                    </button>
                    <button
                        onClick={() => setActiveTab('aggregates')}
                        className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === 'aggregates'
                            ? 'border-blue-500 text-blue-600'
                            : 'border-transparent text-slate-500 hover:text-slate-700'
                            }`}
                    >
                        Aggregates
                    </button>
                </div>
            </div>

            {/* Tab Content */}
            {activeTab === 'results' && (
                <div className="space-y-4">
                    {/* Filter buttons */}
                    <div className="flex gap-2">
                        {(['all', 'passed', 'failed'] as const).map((filter) => (
                            <button
                                key={filter}
                                onClick={() => setResultFilter(filter)}
                                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${resultFilter === filter
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                {filter.charAt(0).toUpperCase() + filter.slice(1)}
                                {filter !== 'all' && (
                                    <span className="ml-1.5">
                                        ({filter === 'passed' ? run.passed : run.failed + run.errors})
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>

                    {/* Results List */}
                    <div className="space-y-3">
                        {filteredResults.length === 0 ? (
                            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500">
                                No {resultFilter === 'all' ? '' : resultFilter} results found
                            </div>
                        ) : (
                            filteredResults.map((result, index) => (
                                <TestResultCard key={result.testId || index} result={result} />
                            ))
                        )}
                    </div>
                </div>
            )}

            {activeTab === 'aggregates' && (
                <AggregatesView aggregates={aggregates} />
            )}
        </div>
    );
}
