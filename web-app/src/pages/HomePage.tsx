import { useNavigate } from 'react-router-dom';
import { FileText, Settings2, Play, RefreshCw } from 'lucide-react';
import { useDashboard } from '@/hooks/use-reports';
import DashboardKPIs from '@/components/features/reports/DashboardKPIs';
import SuccessRateChart from '@/components/features/reports/SuccessRateChart';
import MethodDistributionChart from '@/components/features/reports/MethodDistributionChart';
import SlowestEndpointsChart from '@/components/features/reports/SlowestEndpointsChart';
import RunHistoryTable from '@/components/features/reports/RunHistoryTable';

export default function HomePage() {
    const navigate = useNavigate();
    const {
        stats,
        recentRuns,
        successRateData,
        methodDistribution,
        slowestEndpoints,
        loading,
        refresh
    } = useDashboard();

    return (
        <div className="space-y-8">
            {/* Welcome section */}
            <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl p-8 text-white">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold">Welcome to Swagger AI Agent</h2>
                        <p className="mt-2 text-blue-100">
                            Upload your API specs, configure environments, and start testing with AI assistance.
                        </p>
                    </div>
                    <button
                        onClick={refresh}
                        disabled={loading}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors disabled:opacity-50"
                    >
                        <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* KPI Cards */}
            <DashboardKPIs stats={stats} loading={loading} />

            {/* Quick actions */}
            <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 transition-colors font-sans">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">Quick Actions</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button
                        onClick={() => navigate('/specs')}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
                    >
                        <FileText className="h-5 w-5" />
                        Upload Spec
                    </button>
                    <button
                        onClick={() => navigate('/environments')}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                    >
                        <Settings2 className="h-5 w-5" />
                        New Environment
                    </button>
                    <button
                        onClick={() => navigate('/execute')}
                        className="flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
                    >
                        <Play className="h-5 w-5" />
                        Run Tests
                    </button>
                </div>
            </div>

            {/* Charts Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SuccessRateChart data={successRateData} loading={loading} />
                <MethodDistributionChart data={methodDistribution} loading={loading} />
            </div>

            {/* Slowest Endpoints */}
            <SlowestEndpointsChart data={slowestEndpoints} loading={loading} />

            {/* Recent Runs */}
            <div>
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">Recent Test Runs</h3>
                    <button
                        onClick={() => navigate('/reports')}
                        className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium"
                    >
                        View All →
                    </button>
                </div>
                <RunHistoryTable
                    runs={recentRuns}
                    totalRuns={recentRuns.length}
                    currentPage={1}
                    totalPages={1}
                    loading={loading}
                    onPageChange={() => { }}
                />
            </div>
        </div>
    );
}
