// Report Types for Dashboard and Analytics

export interface DashboardStats {
    totalSpecs: number;
    totalEnvironments: number;
    totalRuns: number;
    averageSuccessRate: number;
    runsThisMonth: number;
    runsLastMonth: number;
    successRateTrend: 'up' | 'down' | 'stable';
}

export interface RunSummary {
    runId: string;
    specId: string;
    specTitle: string;
    envName: string;
    status: 'pending' | 'running' | 'completed' | 'failed' | 'aborted';
    total: number;
    passed: number;
    failed: number;
    errors: number;
    successRate: number;
    duration: number;
    startedAt: string;
    finishedAt?: string;
}

export interface TimeSeriesDataPoint {
    date: string;
    passRate: number;
    failRate: number;
    totalRuns: number;
    [key: string]: string | number;
}

export interface MethodDistribution {
    method: string;
    count: number;
    color: string;
    [key: string]: string | number;
}

export interface SlowEndpoint {
    path: string;
    method: string;
    avgDuration: number;
    maxDuration: number;
    callCount: number;
    [key: string]: string | number;
}

export interface AggregateRow {
    name: string;
    total: number;
    passed: number;
    failed: number;
    errors: number;
    successRate: number;
}

export interface RunAggregates {
    byTag: AggregateRow[];
    byMethod: AggregateRow[];
    byPath: AggregateRow[];
}

export interface DateRange {
    start: string;
    end: string;
    label: string;
}

export interface RunFilters {
    dateRange?: DateRange;
    specId?: string;
    envName?: string;
    status?: string;
}

export interface PaginatedRuns {
    runs: RunSummary[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

// Chart color constants
export const METHOD_COLORS: Record<string, string> = {
    GET: '#3b82f6',     // blue
    POST: '#22c55e',    // green
    PUT: '#eab308',     // yellow
    DELETE: '#ef4444',  // red
    PATCH: '#a855f7',   // purple
    OPTIONS: '#6b7280', // gray
    HEAD: '#14b8a6',    // teal
};

export const STATUS_COLORS: Record<string, string> = {
    passed: '#22c55e',  // green
    failed: '#ef4444',  // red
    error: '#f59e0b',   // amber
    pending: '#6b7280', // gray
    running: '#3b82f6', // blue
};
