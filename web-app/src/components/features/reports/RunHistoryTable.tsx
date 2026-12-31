import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    ChevronUp,
    ChevronDown,
    MoreHorizontal,
    Eye,
    RotateCw,
    Download,
    Trash2,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react';
import type { RunSummary } from '@/types/report.types';
import { exportToJSON, formatRunSummaryForExport } from '@/lib/utils/export';
import { usePreferences } from '@/hooks/use-theme';
import { formatDate as formatUtilityDate } from '@/lib/utils/date';

interface RunHistoryTableProps {
    runs: RunSummary[];
    totalRuns: number;
    currentPage: number;
    totalPages: number;
    loading?: boolean;
    onPageChange: (page: number) => void;
    onRetry?: (runId: string) => void;
    onDelete?: (runId: string) => void;
}

type SortField = 'startedAt' | 'total' | 'passed' | 'failed' | 'duration' | 'successRate';
type SortDirection = 'asc' | 'desc';

export default function RunHistoryTable({
    runs,
    totalRuns,
    currentPage,
    totalPages,
    loading = false,
    onPageChange,
    onRetry,
    onDelete,
}: RunHistoryTableProps) {
    const navigate = useNavigate();
    const { dateFormat } = usePreferences();
    const [sortField, setSortField] = useState<SortField>('startedAt');
    const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
    const [openDropdown, setOpenDropdown] = useState<string | null>(null);

    const handleSort = (field: SortField) => {
        if (sortField === field) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortField(field);
            setSortDirection('desc');
        }
    };

    const sortedRuns = [...runs].sort((a, b) => {
        let aVal = a[sortField];
        let bVal = b[sortField];

        if (sortField === 'startedAt') {
            aVal = new Date(aVal as string).getTime();
            bVal = new Date(bVal as string).getTime();
        }

        if (sortDirection === 'asc') {
            return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        }
        return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
    });

    const formatDate = (dateStr: string) => {
        const datePart = formatUtilityDate(dateStr, dateFormat);
        const timePart = new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return `${datePart} ${timePart}`;
    };

    const formatDuration = (ms: number) => {
        if (ms < 1000) return `${ms}ms`;
        return `${(ms / 1000).toFixed(1)}s`;
    };

    const getSuccessRateColor = (rate: number) => {
        if (rate >= 90) return 'text-green-600 bg-green-50';
        if (rate >= 70) return 'text-yellow-600 bg-yellow-50';
        return 'text-red-600 bg-red-50';
    };

    const SortHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
        <button
            onClick={() => handleSort(field)}
            className="flex items-center gap-1 font-medium hover:text-slate-900 transition-colors"
        >
            {children}
            {sortField === field && (
                sortDirection === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />
            )}
        </button>
    );

    if (loading) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="p-4 space-y-4">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    if (runs.length === 0) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                <p className="text-lg font-medium text-slate-900">No runs found</p>
                <p className="text-slate-500 mt-1">Try adjusting your filters or run some tests</p>
            </div>
        );
    }

    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                    <thead className="bg-slate-50 border-b border-slate-200">
                        <tr className="text-left text-sm text-slate-500">
                            <th className="px-4 py-3">
                                <SortHeader field="startedAt">Date</SortHeader>
                            </th>
                            <th className="px-4 py-3">Spec</th>
                            <th className="px-4 py-3">Environment</th>
                            <th className="px-4 py-3 text-center">
                                <SortHeader field="total">Total</SortHeader>
                            </th>
                            <th className="px-4 py-3 text-center">
                                <SortHeader field="passed">Passed</SortHeader>
                            </th>
                            <th className="px-4 py-3 text-center">
                                <SortHeader field="failed">Failed</SortHeader>
                            </th>
                            <th className="px-4 py-3 text-center">
                                <SortHeader field="successRate">Success</SortHeader>
                            </th>
                            <th className="px-4 py-3 text-right">
                                <SortHeader field="duration">Duration</SortHeader>
                            </th>
                            <th className="px-4 py-3 w-12"></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 transition-colors">
                        {sortedRuns.map((run) => (
                            <tr
                                key={run.runId}
                                className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                                onClick={() => navigate(`/reports/${run.runId}`)}
                            >
                                <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400">
                                    {formatDate(run.startedAt)}
                                </td>
                                <td className="px-4 py-3">
                                    <span className="text-sm font-medium text-slate-900 dark:text-white truncate max-w-[150px] block transition-colors">
                                        {run.specTitle}
                                    </span>
                                </td>
                                <td className="px-4 py-3">
                                    <span className="px-2 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded transition-colors">
                                        {run.envName}
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-center text-sm font-medium text-slate-900 dark:text-white">
                                    {run.total}
                                </td>
                                <td className="px-4 py-3 text-center text-sm font-medium text-green-600">
                                    {run.passed}
                                </td>
                                <td className="px-4 py-3 text-center text-sm font-medium text-red-600">
                                    {run.failed + run.errors}
                                </td>
                                <td className="px-4 py-3 text-center">
                                    <span className={`px-2 py-1 text-xs font-bold rounded ${getSuccessRateColor(run.successRate)}`}>
                                        {run.successRate}%
                                    </span>
                                </td>
                                <td className="px-4 py-3 text-right text-sm text-slate-600 dark:text-slate-400">
                                    {formatDuration(run.duration)}
                                </td>
                                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                                    <div className="relative">
                                        <button
                                            onClick={() => setOpenDropdown(openDropdown === run.runId ? null : run.runId)}
                                            className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
                                        >
                                            <MoreHorizontal className="h-5 w-5 text-slate-400" />
                                        </button>
                                        {openDropdown === run.runId && (
                                            <div className="absolute right-0 mt-1 w-40 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-10 transition-colors">
                                                <button
                                                    onClick={() => { navigate(`/reports/${run.runId}`); setOpenDropdown(null); }}
                                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                                                >
                                                    <Eye className="h-4 w-4" /> View Report
                                                </button>
                                                {onRetry && run.failed > 0 && (
                                                    <button
                                                        onClick={() => { onRetry(run.runId); setOpenDropdown(null); }}
                                                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                                                    >
                                                        <RotateCw className="h-4 w-4" /> Retry Failed
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => {
                                                        exportToJSON(formatRunSummaryForExport(run), `run-${run.runId}`);
                                                        setOpenDropdown(null);
                                                    }}
                                                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                                                >
                                                    <Download className="h-4 w-4" /> Export
                                                </button>
                                                {onDelete && (
                                                    <button
                                                        onClick={() => { onDelete(run.runId); setOpenDropdown(null); }}
                                                        className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                                                    >
                                                        <Trash2 className="h-4 w-4" /> Delete
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                {sortedRuns.map((run) => (
                    <div
                        key={run.runId}
                        className="p-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                        onClick={() => navigate(`/reports/${run.runId}`)}
                    >
                        <div className="flex justify-between items-start mb-2">
                            <div>
                                <p className="font-medium text-slate-900 dark:text-white transition-colors">{run.specTitle}</p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">{formatDate(run.startedAt)}</p>
                            </div>
                            <span className={`px-2 py-1 text-xs font-bold rounded ${getSuccessRateColor(run.successRate)}`}>
                                {run.successRate}%
                            </span>
                        </div>
                        <div className="flex items-center gap-4 text-sm">
                            <span className="text-slate-600 dark:text-slate-400">{run.envName}</span>
                            <span className="text-green-600 dark:text-green-400">{run.passed} ✓</span>
                            <span className="text-red-600 dark:text-red-400">{run.failed + run.errors} ✗</span>
                            <span className="text-slate-500 dark:text-slate-400">{formatDuration(run.duration)}</span>
                        </div>
                    </div>
                ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
                <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 transition-colors">
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        Showing {(currentPage - 1) * 10 + 1} to {Math.min(currentPage * 10, totalRuns)} of {totalRuns}
                    </p>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => onPageChange(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronLeft className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                        </button>
                        <span className="text-sm text-slate-600 dark:text-slate-300">
                            Page {currentPage} of {totalPages}
                        </span>
                        <button
                            onClick={() => onPageChange(currentPage + 1)}
                            disabled={currentPage === totalPages}
                            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <ChevronRight className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
