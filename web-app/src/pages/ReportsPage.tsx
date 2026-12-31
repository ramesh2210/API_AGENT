import { useState, useEffect } from 'react';
import { BarChart3, Download, Filter, X } from 'lucide-react';
import { useRunHistory } from '@/hooks/use-reports';
import { useSpecs } from '@/hooks/use-specs';
import RunHistoryTable from '@/components/features/reports/RunHistoryTable';
import type { RunFilters } from '@/types/report.types';
import { exportToCSV, formatRunSummaryForExport } from '@/lib/utils/export';

export default function ReportsPage() {
    const { specs } = useSpecs();
    const {
        runs,
        totalRuns,
        currentPage,
        totalPages,
        filters,
        loading,
        setPage,
        setFilters,
    } = useRunHistory();

    const [showFilters, setShowFilters] = useState(false);
    const [localFilters, setLocalFilters] = useState<RunFilters>({});

    useEffect(() => {
        setLocalFilters(filters);
    }, [filters]);

    const handleApplyFilters = () => {
        setFilters(localFilters);
        setShowFilters(false);
    };

    const handleClearFilters = () => {
        setLocalFilters({});
        setFilters({});
    };

    const handleExportAll = () => {
        if (runs.length > 0) {
            exportToCSV(
                runs.map(formatRunSummaryForExport),
                `all-runs-export`
            );
        }
    };

    const activeFilterCount = Object.values(filters).filter(Boolean).length;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-slate-900">Reports & Analytics</h2>
                    <p className="text-slate-500">View test execution history and analytics</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={() => setShowFilters(!showFilters)}
                        className={`inline-flex items-center gap-2 px-4 py-2.5 border rounded-lg transition-colors ${activeFilterCount > 0
                            ? 'bg-blue-50 border-blue-200 text-blue-700'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                    >
                        <Filter className="h-5 w-5" />
                        Filters
                        {activeFilterCount > 0 && (
                            <span className="px-1.5 py-0.5 text-xs bg-blue-600 text-white rounded-full">
                                {activeFilterCount}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={handleExportAll}
                        disabled={runs.length === 0}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Download className="h-5 w-5" />
                        Export All
                    </button>
                </div>
            </div>

            {/* Filters Panel */}
            {showFilters && (
                <div className="bg-white rounded-xl border border-slate-200 p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-slate-900">Filter Runs</h3>
                        <button
                            onClick={() => setShowFilters(false)}
                            className="p-1 hover:bg-slate-100 rounded"
                        >
                            <X className="h-5 w-5 text-slate-400" />
                        </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Spec Filter */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                                Specification
                            </label>
                            <select
                                value={localFilters.specId || ''}
                                onChange={(e) => setLocalFilters({ ...localFilters, specId: e.target.value || undefined })}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">All Specs</option>
                                {specs.map((spec) => (
                                    <option key={spec.specId} value={spec.specId}>
                                        {spec.title}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Environment Filter */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                                Environment
                            </label>
                            <input
                                type="text"
                                value={localFilters.envName || ''}
                                onChange={(e) => setLocalFilters({ ...localFilters, envName: e.target.value || undefined })}
                                placeholder="e.g., production"
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>

                        {/* Status Filter */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                                Status
                            </label>
                            <select
                                value={localFilters.status || ''}
                                onChange={(e) => setLocalFilters({ ...localFilters, status: e.target.value || undefined })}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">All Statuses</option>
                                <option value="completed">Completed</option>
                                <option value="failed">Failed</option>
                                <option value="running">Running</option>
                            </select>
                        </div>

                        {/* Date Range */}
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                                Date Range
                            </label>
                            <select
                                value={localFilters.dateRange?.label || ''}
                                onChange={(e) => {
                                    if (e.target.value) {
                                        const now = new Date();
                                        let start: Date;
                                        switch (e.target.value) {
                                            case '7days':
                                                start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                                                break;
                                            case '30days':
                                                start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                                                break;
                                            case '90days':
                                                start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
                                                break;
                                            default:
                                                start = new Date(0);
                                        }
                                        setLocalFilters({
                                            ...localFilters,
                                            dateRange: {
                                                start: start.toISOString(),
                                                end: now.toISOString(),
                                                label: e.target.value,
                                            },
                                        });
                                    } else {
                                        setLocalFilters({ ...localFilters, dateRange: undefined });
                                    }
                                }}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            >
                                <option value="">All Time</option>
                                <option value="7days">Last 7 Days</option>
                                <option value="30days">Last 30 Days</option>
                                <option value="90days">Last 90 Days</option>
                            </select>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-200">
                        <button
                            onClick={handleApplyFilters}
                            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                        >
                            Apply Filters
                        </button>
                        <button
                            onClick={handleClearFilters}
                            className="px-4 py-2 text-slate-600 hover:text-slate-900 transition-colors"
                        >
                            Clear All
                        </button>
                    </div>
                </div>
            )}

            {/* Run History */}
            {runs.length === 0 && !loading ? (
                <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
                    <div className="mx-auto w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                        <BarChart3 className="h-12 w-12 text-slate-400" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">No test runs yet</h3>
                    <p className="text-slate-500 mt-2">
                        Run your first API test to see reports and analytics here.
                    </p>
                </div>
            ) : (
                <RunHistoryTable
                    runs={runs}
                    totalRuns={totalRuns}
                    currentPage={currentPage}
                    totalPages={totalPages}
                    loading={loading}
                    onPageChange={setPage}
                />
            )}
        </div>
    );
}
