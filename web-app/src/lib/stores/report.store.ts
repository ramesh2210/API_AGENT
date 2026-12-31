import { create } from 'zustand';
import { executionApi } from '@/lib/api/execution.api';
import { specApi } from '@/lib/api/spec.api';
import { environmentApi } from '@/lib/api/environment.api';
import { METHOD_COLORS } from '@/types/report.types';
import type {
    DashboardStats,
    RunSummary,
    TimeSeriesDataPoint,
    MethodDistribution,
    SlowEndpoint,
    RunFilters,
} from '@/types/report.types';

// Extended run type to handle both backend and frontend field names
interface ExtendedRun {
    runId: string;
    specId: string;
    environmentId?: string;
    envName?: string;
    specTitle?: string;
    status?: string;
    startedAt: string;
    finishedAt?: string;
    // Backend uses these names
    total?: number;
    passed?: number;
    failed?: number;
    errors?: number;
    // Frontend types use these names
    totalTests?: number;
    passedTests?: number;
    failedTests?: number;
    errorTests?: number;
    duration?: number;
    results?: any[];
}

interface ReportState {
    // Dashboard data
    dashboardStats: DashboardStats | null;
    recentRuns: RunSummary[];
    successRateData: TimeSeriesDataPoint[];
    methodDistribution: MethodDistribution[];
    slowestEndpoints: SlowEndpoint[];

    // Runs list
    runs: RunSummary[];
    totalRuns: number;
    currentPage: number;
    pageSize: number;
    filters: RunFilters;

    // Loading states
    loading: boolean;
    error: string | null;

    // Actions
    fetchDashboardStats: () => Promise<void>;
    fetchRecentRuns: (limit?: number) => Promise<void>;
    fetchRuns: (page?: number, filters?: RunFilters) => Promise<void>;
    setFilters: (filters: RunFilters) => void;
    setPage: (page: number) => void;
    clearError: () => void;
}

// Helper to extract run stats regardless of field naming convention
function getRunStats(run: ExtendedRun) {
    return {
        total: run.total ?? run.totalTests ?? 0,
        passed: run.passed ?? run.passedTests ?? 0,
        failed: run.failed ?? run.failedTests ?? 0,
        errors: run.errors ?? run.errorTests ?? 0,
        envName: run.envName ?? run.environmentId ?? '',
        specTitle: run.specTitle ?? run.specId ?? '',
    };
}

export const useReportStore = create<ReportState>((set, get) => ({
    // Initial state
    dashboardStats: null,
    recentRuns: [],
    successRateData: [],
    methodDistribution: [],
    slowestEndpoints: [],
    runs: [],
    totalRuns: 0,
    currentPage: 1,
    pageSize: 10,
    filters: {},
    loading: false,
    error: null,

    fetchDashboardStats: async () => {
        set({ loading: true, error: null });
        try {
            // Fetch specs count
            const specs = await specApi.listSpecs();
            const totalSpecs = specs.length;

            // Fetch environments count (aggregate from all specs)
            let totalEnvironments = 0;
            for (const spec of specs) {
                try {
                    const envs = await environmentApi.listBySpec(spec.specId);
                    totalEnvironments += envs.length;
                } catch {
                    // Ignore errors for individual specs
                }
            }

            // Fetch runs
            const runsResponse = await executionApi.listRuns(100);
            const allRuns: ExtendedRun[] = Array.isArray(runsResponse) ? runsResponse : [];
            const totalRunsCount = allRuns.length;

            // Calculate success rate
            let totalTests = 0;
            let passedTests = 0;
            for (const run of allRuns) {
                const stats = getRunStats(run);
                totalTests += stats.total;
                passedTests += stats.passed;
            }
            const averageSuccessRate = totalTests > 0 ? (passedTests / totalTests) * 100 : 0;

            // Calculate runs this month vs last month
            const now = new Date();
            const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
            const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

            const runsThisMonth = allRuns.filter(r => new Date(r.startedAt) >= thisMonthStart).length;
            const runsLastMonth = allRuns.filter(r => {
                const d = new Date(r.startedAt);
                return d >= lastMonthStart && d < thisMonthStart;
            }).length;

            const successRateTrend: 'up' | 'down' | 'stable' =
                runsThisMonth > runsLastMonth ? 'up' :
                    runsThisMonth < runsLastMonth ? 'down' : 'stable';

            const dashboardStats: DashboardStats = {
                totalSpecs,
                totalEnvironments,
                totalRuns: totalRunsCount,
                averageSuccessRate: Math.round(averageSuccessRate * 10) / 10,
                runsThisMonth,
                runsLastMonth,
                successRateTrend,
            };

            // Calculate method distribution from runs
            const methodCounts: Record<string, number> = {};
            for (const run of allRuns) {
                if (run.results) {
                    for (const result of run.results) {
                        const method = result.request?.method || result.method || 'GET';
                        methodCounts[method] = (methodCounts[method] || 0) + 1;
                    }
                }
            }

            const methodDistribution: MethodDistribution[] = Object.entries(methodCounts).map(([method, count]) => ({
                method,
                count,
                color: METHOD_COLORS[method] || '#6b7280',
            }));

            // Calculate success rate over time (last 7 days)
            const successRateData: TimeSeriesDataPoint[] = [];
            for (let i = 6; i >= 0; i--) {
                const date = new Date();
                date.setDate(date.getDate() - i);
                const dateStr = date.toISOString().split('T')[0];

                const dayRuns = allRuns.filter(r =>
                    r.startedAt && r.startedAt.startsWith(dateStr)
                );

                let dayTotal = 0;
                let dayPassed = 0;
                let dayFailed = 0;
                for (const run of dayRuns) {
                    const stats = getRunStats(run);
                    dayTotal += stats.total;
                    dayPassed += stats.passed;
                    dayFailed += stats.failed + stats.errors;
                }

                successRateData.push({
                    date: dateStr,
                    passRate: dayTotal > 0 ? Math.round((dayPassed / dayTotal) * 100) : 0,
                    failRate: dayTotal > 0 ? Math.round((dayFailed / dayTotal) * 100) : 0,
                    totalRuns: dayRuns.length,
                });
            }

            // Calculate slowest endpoints
            const endpointDurations: Record<string, { total: number; count: number; max: number; method: string }> = {};
            for (const run of allRuns) {
                if (run.results) {
                    for (const result of run.results) {
                        const path = result.request?.url || result.path || result.operationId || 'unknown';
                        const method = result.request?.method || result.method || 'GET';
                        const duration = result.duration || 0;

                        if (!endpointDurations[path]) {
                            endpointDurations[path] = { total: 0, count: 0, max: 0, method };
                        }
                        endpointDurations[path].total += duration;
                        endpointDurations[path].count += 1;
                        endpointDurations[path].max = Math.max(endpointDurations[path].max, duration);
                    }
                }
            }

            const slowestEndpoints: SlowEndpoint[] = Object.entries(endpointDurations)
                .map(([path, data]) => ({
                    path,
                    method: data.method,
                    avgDuration: Math.round(data.total / data.count),
                    maxDuration: data.max,
                    callCount: data.count,
                }))
                .sort((a, b) => b.avgDuration - a.avgDuration)
                .slice(0, 10);

            set({
                dashboardStats,
                methodDistribution,
                successRateData,
                slowestEndpoints,
                loading: false
            });
        } catch (error: any) {
            set({ error: error.message || 'Failed to fetch dashboard stats', loading: false });
        }
    },

    fetchRecentRuns: async (limit = 5) => {
        set({ loading: true, error: null });
        try {
            const runsResponse = await executionApi.listRuns(limit);
            const runs: ExtendedRun[] = Array.isArray(runsResponse) ? runsResponse : [];

            const recentRuns: RunSummary[] = runs.map(run => {
                const stats = getRunStats(run);
                return {
                    runId: run.runId,
                    specId: run.specId,
                    specTitle: stats.specTitle,
                    envName: stats.envName,
                    status: run.finishedAt ? 'completed' : (run.status as any || 'completed'),
                    total: stats.total,
                    passed: stats.passed,
                    failed: stats.failed,
                    errors: stats.errors,
                    successRate: stats.total > 0 ? Math.round((stats.passed / stats.total) * 100) : 0,
                    duration: run.duration || 0,
                    startedAt: run.startedAt,
                    finishedAt: run.finishedAt,
                };
            });

            set({ recentRuns, loading: false });
        } catch (error: any) {
            set({ error: error.message || 'Failed to fetch recent runs', loading: false });
        }
    },

    fetchRuns: async (page = 1, filters?: RunFilters) => {
        const state = get();
        const currentFilters = filters || state.filters;

        set({ loading: true, error: null, currentPage: page });
        try {
            const runsResponse = await executionApi.listRuns(100);
            let allRuns: ExtendedRun[] = Array.isArray(runsResponse) ? runsResponse : [];

            // Apply filters
            if (currentFilters.specId) {
                allRuns = allRuns.filter(r => r.specId === currentFilters.specId);
            }
            if (currentFilters.envName) {
                const envName = currentFilters.envName;
                allRuns = allRuns.filter(r => {
                    const runEnv = r.envName ?? r.environmentId ?? '';
                    return runEnv === envName;
                });
            }
            if (currentFilters.status) {
                allRuns = allRuns.filter(r => r.status === currentFilters.status);
            }
            if (currentFilters.dateRange) {
                const start = new Date(currentFilters.dateRange.start);
                const end = new Date(currentFilters.dateRange.end);
                allRuns = allRuns.filter(r => {
                    const d = new Date(r.startedAt);
                    return d >= start && d <= end;
                });
            }

            // Paginate
            const { pageSize } = state;
            const startIdx = (page - 1) * pageSize;
            const paginatedRuns = allRuns.slice(startIdx, startIdx + pageSize);

            const runs: RunSummary[] = paginatedRuns.map(run => {
                const stats = getRunStats(run);
                return {
                    runId: run.runId,
                    specId: run.specId,
                    specTitle: stats.specTitle,
                    envName: stats.envName,
                    status: run.finishedAt ? 'completed' : (run.status as any || 'completed'),
                    total: stats.total,
                    passed: stats.passed,
                    failed: stats.failed,
                    errors: stats.errors,
                    successRate: stats.total > 0 ? Math.round((stats.passed / stats.total) * 100) : 0,
                    duration: run.duration || 0,
                    startedAt: run.startedAt,
                    finishedAt: run.finishedAt,
                };
            });

            set({
                runs,
                totalRuns: allRuns.length,
                filters: currentFilters,
                loading: false
            });
        } catch (error: any) {
            set({ error: error.message || 'Failed to fetch runs', loading: false });
        }
    },

    setFilters: (filters: RunFilters) => {
        set({ filters });
        get().fetchRuns(1, filters);
    },

    setPage: (page: number) => {
        get().fetchRuns(page);
    },

    clearError: () => set({ error: null }),
}));
