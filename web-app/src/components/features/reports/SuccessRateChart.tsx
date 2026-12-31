import { useState } from 'react';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
} from 'recharts';
import type { TimeSeriesDataPoint } from '@/types/report.types';
import { useTheme } from '@/hooks/use-theme';

interface SuccessRateChartProps {
    data: TimeSeriesDataPoint[];
    loading?: boolean;
}

const dateRanges = [
    { value: 7, label: '7 Days' },
    { value: 30, label: '30 Days' },
    { value: 90, label: '90 Days' },
];

export default function SuccessRateChart({ data, loading = false }: SuccessRateChartProps) {
    const [selectedRange, setSelectedRange] = useState(7);
    const { isDark } = useTheme();

    if (loading) {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors">
                <div className="flex justify-between items-center mb-6">
                    <div className="h-6 w-40 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                    <div className="h-8 w-32 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                </div>
                <div className="h-[300px] bg-slate-100 dark:bg-slate-700 rounded animate-pulse" />
            </div>
        );
    }

    // Format date for display
    const formatDate = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    // Custom tooltip
    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className="bg-slate-800 text-white px-4 py-3 rounded-lg shadow-lg">
                    <p className="font-medium mb-2">{formatDate(label)}</p>
                    {payload.map((entry: any, index: number) => (
                        <p key={index} className="text-sm" style={{ color: entry.color }}>
                            {entry.name}: {entry.value}%
                        </p>
                    ))}
                    <p className="text-xs text-slate-400 mt-1">
                        {payload[0]?.payload?.totalRuns || 0} runs
                    </p>
                </div>
            );
        }
        return null;
    };

    const hasData = data.some(d => d.totalRuns > 0);

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors">
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6">
                <div>
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white transition-colors">Success Rate Trend</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">Pass/fail rates over time</p>
                </div>
                <div className="flex gap-1 p-1 bg-slate-100 dark:bg-slate-700 rounded-lg transition-colors">
                    {dateRanges.map((range) => (
                        <button
                            key={range.value}
                            onClick={() => setSelectedRange(range.value)}
                            className={`px-3 py-1.5 text-sm font-medium rounded-md transition-all ${selectedRange === range.value
                                ? 'bg-white dark:bg-slate-600 text-slate-900 dark:text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                                }`}
                        >
                            {range.label}
                        </button>
                    ))}
                </div>
            </div>

            {!hasData ? (
                <div className="h-[300px] flex items-center justify-center text-slate-400 dark:text-slate-500">
                    <div className="text-center">
                        <p className="text-lg font-medium">No data available</p>
                        <p className="text-sm">Run some tests to see success rate trends</p>
                    </div>
                </div>
            ) : (
                <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} />
                        <XAxis
                            dataKey="date"
                            tickFormatter={formatDate}
                            stroke={isDark ? '#64748b' : '#94a3b8'}
                            fontSize={12}
                        />
                        <YAxis
                            domain={[0, 100]}
                            tickFormatter={(v) => `${v}%`}
                            stroke={isDark ? '#64748b' : '#94a3b8'}
                            fontSize={12}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Legend
                            wrapperStyle={{ paddingTop: '20px' }}
                        />
                        <Line
                            type="monotone"
                            dataKey="passRate"
                            name="Passed %"
                            stroke="#22c55e"
                            strokeWidth={2}
                            dot={{ fill: '#22c55e', strokeWidth: 2 }}
                            activeDot={{ r: 6 }}
                        />
                        <Line
                            type="monotone"
                            dataKey="failRate"
                            name="Failed %"
                            stroke="#ef4444"
                            strokeWidth={2}
                            dot={{ fill: '#ef4444', strokeWidth: 2 }}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                </ResponsiveContainer>
            )}
        </div>
    );
}
