import { useState } from 'react';
import { Download } from 'lucide-react';
import type { AggregateRow, RunAggregates } from '@/types/report.types';
import { exportToCSV } from '@/lib/utils/export';

interface AggregatesViewProps {
    aggregates: RunAggregates;
    loading?: boolean;
}

type TabKey = 'byTag' | 'byMethod' | 'byPath';

const tabs: { key: TabKey; label: string }[] = [
    { key: 'byTag', label: 'By Tag' },
    { key: 'byMethod', label: 'By Method' },
    { key: 'byPath', label: 'By Path' },
];

export default function AggregatesView({ aggregates, loading = false }: AggregatesViewProps) {
    const [activeTab, setActiveTab] = useState<TabKey>('byTag');

    const getSuccessRateColor = (rate: number) => {
        if (rate >= 90) return 'text-green-600 bg-green-50';
        if (rate >= 70) return 'text-yellow-600 bg-yellow-50';
        return 'text-red-600 bg-red-50';
    };

    const handleExport = () => {
        const data = aggregates[activeTab];
        if (data.length > 0) {
            exportToCSV(
                data.map(row => ({
                    Name: row.name,
                    Total: row.total,
                    Passed: row.passed,
                    Failed: row.failed,
                    Errors: row.errors,
                    'Success Rate': `${row.successRate}%`,
                })),
                `aggregates-${activeTab}`
            );
        }
    };

    if (loading) {
        return (
            <div className="bg-white rounded-xl border border-slate-200 p-6">
                <div className="h-8 w-48 bg-slate-200 rounded animate-pulse mb-6" />
                <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-10 bg-slate-100 rounded animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    const currentData = aggregates[activeTab] || [];

    return (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            {/* Header with tabs */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-200">
                <div className="flex">
                    {tabs.map((tab) => (
                        <button
                            key={tab.key}
                            onClick={() => setActiveTab(tab.key)}
                            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${activeTab === tab.key
                                    ? 'border-blue-500 text-blue-600'
                                    : 'border-transparent text-slate-500 hover:text-slate-700'
                                }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>
                <div className="px-4 py-2">
                    <button
                        onClick={handleExport}
                        disabled={currentData.length === 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Download className="h-4 w-4" />
                        Export CSV
                    </button>
                </div>
            </div>

            {/* Table */}
            {currentData.length === 0 ? (
                <div className="p-12 text-center text-slate-500">
                    <p>No aggregate data available</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-slate-50 border-b border-slate-200">
                            <tr className="text-left text-sm text-slate-500">
                                <th className="px-4 py-3 font-medium">Name</th>
                                <th className="px-4 py-3 text-center font-medium">Total</th>
                                <th className="px-4 py-3 text-center font-medium">Passed</th>
                                <th className="px-4 py-3 text-center font-medium">Failed</th>
                                <th className="px-4 py-3 text-center font-medium">Errors</th>
                                <th className="px-4 py-3 text-center font-medium">Success Rate</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {currentData.map((row, index) => (
                                <tr key={index} className="hover:bg-slate-50">
                                    <td className="px-4 py-3">
                                        <span className="text-sm font-medium text-slate-900 truncate max-w-[200px] block">
                                            {row.name}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm font-medium text-slate-700">
                                        {row.total}
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm font-medium text-green-600">
                                        {row.passed}
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm font-medium text-red-600">
                                        {row.failed}
                                    </td>
                                    <td className="px-4 py-3 text-center text-sm font-medium text-amber-600">
                                        {row.errors}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <span className={`px-2 py-1 text-xs font-bold rounded ${getSuccessRateColor(row.successRate)}`}>
                                            {row.successRate}%
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                        {/* Summary footer */}
                        <tfoot className="bg-slate-50 border-t border-slate-200">
                            <tr className="text-sm font-medium">
                                <td className="px-4 py-3 text-slate-900">Total</td>
                                <td className="px-4 py-3 text-center text-slate-900">
                                    {currentData.reduce((sum, r) => sum + r.total, 0)}
                                </td>
                                <td className="px-4 py-3 text-center text-green-600">
                                    {currentData.reduce((sum, r) => sum + r.passed, 0)}
                                </td>
                                <td className="px-4 py-3 text-center text-red-600">
                                    {currentData.reduce((sum, r) => sum + r.failed, 0)}
                                </td>
                                <td className="px-4 py-3 text-center text-amber-600">
                                    {currentData.reduce((sum, r) => sum + r.errors, 0)}
                                </td>
                                <td className="px-4 py-3 text-center">
                                    {(() => {
                                        const totalTests = currentData.reduce((sum, r) => sum + r.total, 0);
                                        const passedTests = currentData.reduce((sum, r) => sum + r.passed, 0);
                                        const rate = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;
                                        return (
                                            <span className={`px-2 py-1 text-xs font-bold rounded ${getSuccessRateColor(rate)}`}>
                                                {rate}%
                                            </span>
                                        );
                                    })()}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            )}
        </div>
    );
}
