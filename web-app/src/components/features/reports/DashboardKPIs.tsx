import { FileText, Settings2, Play, BarChart3, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import type { DashboardStats } from '@/types/report.types';

interface DashboardKPIsProps {
    stats: DashboardStats | null;
    loading?: boolean;
}

const kpiConfig = [
    {
        key: 'totalSpecs',
        label: 'Total Specs',
        icon: FileText,
        color: 'from-blue-500 to-blue-600',
        bgColor: 'bg-blue-500',
    },
    {
        key: 'totalEnvironments',
        label: 'Environments',
        icon: Settings2,
        color: 'from-green-500 to-green-600',
        bgColor: 'bg-green-500',
    },
    {
        key: 'totalRuns',
        label: 'Test Runs',
        icon: Play,
        color: 'from-purple-500 to-purple-600',
        bgColor: 'bg-purple-500',
    },
    {
        key: 'averageSuccessRate',
        label: 'Success Rate',
        icon: BarChart3,
        color: 'from-amber-500 to-amber-600',
        bgColor: 'bg-amber-500',
        suffix: '%',
        showTrend: true,
    },
];

export default function DashboardKPIs({ stats, loading = false }: DashboardKPIsProps) {
    if (loading) {
        return (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                    <div
                        key={i}
                        className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 animate-pulse"
                    >
                        <div className="flex items-center">
                            <div className="bg-slate-200 dark:bg-slate-700 rounded-lg p-3 w-12 h-12" />
                            <div className="ml-4 space-y-2">
                                <div className="h-4 w-20 bg-slate-200 dark:bg-slate-700 rounded" />
                                <div className="h-6 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {kpiConfig.map((kpi) => {
                const Icon = kpi.icon;
                const value = stats ? (stats as any)[kpi.key] : 0;
                const displayValue = kpi.suffix ? `${value}${kpi.suffix}` : value;

                return (
                    <div
                        key={kpi.key}
                        className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 shadow-sm hover:shadow-md transition-all duration-200 group"
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center">
                                <div className={`${kpi.bgColor} rounded-lg p-3 group-hover:scale-110 transition-transform duration-200`}>
                                    <Icon className="h-6 w-6 text-white" />
                                </div>
                                <div className="ml-4">
                                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{kpi.label}</p>
                                    <p className="text-2xl font-bold text-slate-900 dark:text-white transition-colors">{displayValue}</p>
                                </div>
                            </div>

                            {kpi.showTrend && stats && (
                                <div className="flex items-center">
                                    {stats.successRateTrend === 'up' && (
                                        <TrendingUp className="h-5 w-5 text-green-500" />
                                    )}
                                    {stats.successRateTrend === 'down' && (
                                        <TrendingDown className="h-5 w-5 text-red-500" />
                                    )}
                                    {stats.successRateTrend === 'stable' && (
                                        <Minus className="h-5 w-5 text-slate-400" />
                                    )}
                                </div>
                            )}
                        </div>

                        {kpi.key === 'totalRuns' && stats && (
                            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-700">
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    <span className="font-medium text-slate-700 dark:text-slate-300">{stats.runsThisMonth}</span> this month
                                    {stats.runsLastMonth > 0 && (
                                        <span className="ml-2 text-slate-400 dark:text-slate-500">
                                            vs {stats.runsLastMonth} last month
                                        </span>
                                    )}
                                </p>
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
