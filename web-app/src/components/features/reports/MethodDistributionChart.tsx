import {
    PieChart,
    Pie,
    Cell,
    ResponsiveContainer,
    Legend,
    Tooltip,
} from 'recharts';
import type { MethodDistribution } from '@/types/report.types';
import { METHOD_COLORS } from '@/types/report.types';

interface MethodDistributionChartProps {
    data: MethodDistribution[];
    loading?: boolean;
}

export default function MethodDistributionChart({ data, loading = false }: MethodDistributionChartProps) {
    if (loading) {
        return (
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors">
                <div className="h-6 w-48 bg-slate-200 dark:bg-slate-700 rounded animate-pulse mb-6" />
                <div className="h-[250px] flex items-center justify-center">
                    <div className="w-40 h-40 rounded-full bg-slate-100 dark:bg-slate-700 animate-pulse" />
                </div>
            </div>
        );
    }

    const total = data.reduce((sum, d) => sum + d.count, 0);

    // Simple tooltip
    const CustomTooltip = (props: any) => {
        const { active, payload } = props;
        if (active && payload && payload.length) {
            const item = payload[0];
            const percentage = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0';
            return (
                <div className="bg-slate-800 text-white px-4 py-3 rounded-lg shadow-lg">
                    <p className="font-medium" style={{ color: item.payload.color }}>
                        {item.name}
                    </p>
                    <p className="text-sm">
                        {item.value} tests ({percentage}%)
                    </p>
                </div>
            );
        }
        return null;
    };

    // Simple legend
    const renderLegend = (props: any) => {
        const { payload } = props;
        if (!payload) return null;
        return (
            <div className="flex flex-wrap justify-center gap-4 mt-4">
                {payload.map((entry: any, index: number) => (
                    <div key={index} className="flex items-center gap-2">
                        <div
                            className="w-3 h-3 rounded-full"
                            style={{ backgroundColor: entry.color }}
                        />
                        <span className="text-sm text-slate-600 dark:text-slate-400 transition-colors">
                            {entry.value} ({data.find(d => d.method === entry.value)?.count || 0})
                        </span>
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors">
            <div className="mb-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white transition-colors">Method Distribution</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">Tests by HTTP method</p>
            </div>

            {data.length === 0 ? (
                <div className="h-[250px] flex items-center justify-center text-slate-400 dark:text-slate-500">
                    <div className="text-center">
                        <p className="text-lg font-medium">No data available</p>
                        <p className="text-sm">Run some tests to see method distribution</p>
                    </div>
                </div>
            ) : (
                <div className="relative">
                    {/* Center total label */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ marginTop: '-20px' }}>
                        <div className="text-center">
                            <div className="text-2xl font-bold text-slate-900 dark:text-white transition-colors">{total}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">Total Tests</div>
                        </div>
                    </div>
                    <ResponsiveContainer width="100%" height={250}>
                        <PieChart>
                            <Pie
                                data={data}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={90}
                                paddingAngle={2}
                                dataKey="count"
                                nameKey="method"
                            >
                                {data.map((entry, index) => (
                                    <Cell
                                        key={`cell-${index}`}
                                        fill={entry.color || METHOD_COLORS[entry.method] || '#6b7280'}
                                    />
                                ))}
                            </Pie>
                            <Tooltip content={<CustomTooltip />} />
                            <Legend content={renderLegend} />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            )}
        </div>
    );
}
