// Execution Types for API responses

export interface RunPlan {
    specId: string;
    environmentId: string;
    operationIds: string[];
    options?: RunOptions;
}

export interface RunOptions {
    timeout?: number;
    retryCount?: number;
    includeNegativeTests?: boolean;
    includeAuthTests?: boolean;
    includeBoundaryTests?: boolean;
    // Optional per-operation overrides (operationId -> overrides)
    operationOverrides?: Record<string, any> | null;
    // When true, treat the provided `operationOverrides` as a generic override
    // object and apply it to all selected operations (frontend convenience)
    applyOverridesToSelected?: boolean;
    // Where each operation's data came from (shown as a badge in the editor)
    overrideSources?: Record<string, 'ai' | 'schema' | 'edited'>;
    // Operation ids whose data editor currently holds invalid JSON (blocks running)
    invalidOverrideOps?: string[];
}

export interface RunReport {
    runId: string;
    specId: string;
    environmentId: string;
    status: RunStatus;
    startedAt: string;
    finishedAt?: string;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    errorTests: number;
    duration?: number;
    results: TestResult[];
    logs?: LogEntry[];
}

export type RunStatus = 'pending' | 'running' | 'completed' | 'failed' | 'aborted';

export interface TestResult {
    testId: string;
    operationId: string;
    method: string;
    path: string;
    status: TestStatus;
    duration: number;
    request?: RequestDetails;
    response?: ResponseDetails;
    error?: string;
    assertions?: AssertionResult[];
}

export type TestStatus = 'passed' | 'failed' | 'error' | 'skipped';

export interface RequestDetails {
    url: string;
    method: string;
    headers?: Record<string, unknown>;
    body?: any;
}

export interface ResponseDetails {
    status: number;
    statusText?: string;
    headers?: Record<string, unknown>;
    body?: any;
    duration: number;
}

export interface AssertionResult {
    name: string;
    passed: boolean;
    message?: string;
}

export interface LogEntry {
    timestamp: string;
    level: 'info' | 'success' | 'error' | 'warning';
    message: string;
    operationId?: string;
}

export interface ExecutionSummary {
    runId: string;
    specTitle: string;
    environmentName: string;
    status: RunStatus;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    startedAt: string;
    duration?: number;
}
