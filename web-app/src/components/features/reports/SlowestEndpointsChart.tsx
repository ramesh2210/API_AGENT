import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell,
} from 'recharts';
import type { SlowEndpoint } from '@/types/report.types';
import { useTheme } from '@/hooks/use-theme';

interface SlowestEndpointsChartProps {
    data: SlowEndpoint[];
    loading?: boolean;
}

// Color based on duration
const getDurationColor = (duration: number): string => {
    if (duration < 500) return '#22c55e';   // green - fast
    if (duration < 2000) return '#eab308';  // yellow - medium
    return '#ef4444';                        // red - slow
};

export default function SlowestEndpointsChart({ data, loading = false }: SlowestEndpointsChartProps) {
    const { isDark } = useTheme();
    if (loading) {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors">
                <div className="h-6 w-48 bg-slate-200 dark:bg-slate-700 rounded animate-pulse mb-6" />
                <div className="space-y-3">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="flex items-center gap-4">
                            <div className="h-4 w-32 bg-slate-200 dark:bg-slate-700 rounded animate-pulse" />
                            <div className="flex-1 h-6 bg-slate-100 dark:bg-slate-700 rounded animate-pulse" />
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    // Truncate long paths
    const truncatePath = (path: string, maxLength = 40): string => {
        if (path.length <= maxLength) return path;
        return '...' + path.slice(-maxLength);
    };

    // Prepare data with truncated paths
    const chartData = data.map(d => ({
        ...d,
        displayPath: truncatePath(d.path),
        color: getDurationColor(d.avgDuration),
    }));

    // Custom tooltip
    const CustomTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            const item = payload[0].payload;
            return (
                <div className="bg-slate-800 text-white px-4 py-3 rounded-lg shadow-lg max-w-xs">
                    <p className="font-medium text-xs break-all mb-2">{item.path}</p>
                    <div className="space-y-1 text-sm">
                        <p>
                            <span className="text-slate-400">Method:</span> {item.method}
                        </p>
                        <p>
                            <span className="text-slate-400">Avg Duration:</span>{' '}
                            <span style={{ color: item.color }}>{item.avgDuration}ms</span>
                        </p>
                        <p>
                            <span className="text-slate-400">Max Duration:</span> {item.maxDuration}ms
                        </p>
                        <p>
                            <span className="text-slate-400">Calls:</span> {item.callCount}
                        </p>
                    </div>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors">
            <div className="mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white transition-colors">Slowest Endpoints</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">Top 10 by average response time</p>
            </div>

            {/* Legend */}
            <div className="flex gap-6 mb-4 text-xs transition-colors">
                <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-green-500" />
                    <span className="text-slate-600 dark:text-slate-400">&lt; 500ms</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-yellow-500" />
                    <span className="text-slate-600 dark:text-slate-400">&lt; 2000ms</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <div className="w-3 h-3 rounded bg-red-500" />
                    <span className="text-slate-600 dark:text-slate-400">&gt; 2000ms</span>
                </div>
            </div>

            {data.length === 0 ? (
                <div className="h-[300px] flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors">
                    <div className="text-center">
                        <p className="text-lg font-medium">No data available</p>
                        <p className="text-sm">Run some tests to see endpoint performance</p>
                    </div>
                </div>
            ) : (
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{ top: 5, right: 30, left: 120, bottom: 5 }}
                    >
                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#334155' : '#e2e8f0'} horizontal={false} />
                        <XAxis
                            type="number"
                            tickFormatter={(v) => `${v}ms`}
                            stroke={isDark ? '#64748b' : '#94a3b8'}
                            fontSize={12}
                        />
                        <YAxis
                            type="category"
                            dataKey="displayPath"
                            width={110}
                            stroke={isDark ? '#64748b' : '#94a3b8'}
                            fontSize={11}
                            tickFormatter={(v) => v}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Bar dataKey="avgDuration" radius={[0, 4, 4, 0]}>
                            {chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            )}
        </div>
    );
}
