import { useEffect } from 'react';
import { useReportStore } from '@/lib/stores/report.store';
import type { RunFilters } from '@/types/report.types';

/**
 * Hook for dashboard data (KPIs, charts)
 */
export function useDashboard() {
    const store = useReportStore();

    useEffect(() => {
        store.fetchDashboardStats();
        store.fetchRecentRuns(5);
    }, []);

    return {
        stats: store.dashboardStats,
        recentRuns: store.recentRuns,
        successRateData: store.successRateData,
        methodDistribution: store.methodDistribution,
        slowestEndpoints: store.slowestEndpoints,
        loading: store.loading,
        error: store.error,
        refresh: () => {
            store.fetchDashboardStats();
            store.fetchRecentRuns(5);
        },
    };
}

/**
 * Hook for run history with pagination and filters
 */
export function useRunHistory(initialFilters?: RunFilters) {
    const store = useReportStore();

    useEffect(() => {
        store.fetchRuns(1, initialFilters);
    }, []);

    return {
        runs: store.runs,
        totalRuns: store.totalRuns,
        currentPage: store.currentPage,
        pageSize: store.pageSize,
        totalPages: Math.ceil(store.totalRuns / store.pageSize),
        filters: store.filters,
        loading: store.loading,
        error: store.error,
        setPage: store.setPage,
        setFilters: store.setFilters,
        refresh: () => store.fetchRuns(store.currentPage, store.filters),
    };
}

/**
 * Hook for a single run report
 */
export function useRunReport(runId: string | null) {
    const store = useReportStore();

    useEffect(() => {
        if (runId) {
            // The run details are fetched via execution API
            // This hook can be extended for specific report needs
        }
    }, [runId]);

    return {
        loading: store.loading,
        error: store.error,
    };
}
