import apiClient from './client';

export type ExtractSource = 'response.body' | 'response.header' | 'response.status' | 'request.body';

export interface ChainExtract {
    var: string;
    from: ExtractSource;
    path?: string;
}

export interface ChainStep {
    id: string;
    operationId: string;
    name?: string;
    pathParams?: Record<string, any>;
    queryParams?: Record<string, any>;
    headers?: Record<string, string>;
    body?: any;
    extract?: ChainExtract[];
    expectStatus?: number[];
}

export type ChainFix =
    | { kind: 'addProducer'; producerOperationId: string; param: string; beforeStepId: string }
    | { kind: 'linkVar'; stepId: string; param: string; var: string }
    | { kind: 'linkBody'; stepId: string; field: string; var: string }
    | { kind: 'moveAfter'; stepId: string; afterStepId: string }
    | { kind: 'moveToEnd'; stepId: string };

export interface ChainIssue {
    stepId?: string;
    stepIndex?: number;
    operationId?: string;
    severity: 'error' | 'warning' | 'info';
    message: string;
    fix?: ChainFix;
    fixLabel?: string;
}

export interface ChainAnalysis {
    ready: boolean;
    errors: number;
    warnings: number;
    issues: ChainIssue[];
}

export interface ChainPlan {
    steps: ChainStep[];
    source: 'heuristic' | 'ai';
    warnings: string[];
    autoPicked?: boolean;
    pickedOperationIds?: string[];
    pickReason?: string;
    pickSource?: 'ai' | 'heuristic';
    applied?: string[];
    analysis?: ChainAnalysis;
}

export interface ChainStepResult {
    stepId: string;
    operationId: string;
    name?: string;
    status: 'passed' | 'failed' | 'error' | 'skipped';
    statusCode?: number;
    expectedStatus: number[];
    durationMs?: number;
    request?: { method: string; url: string; params?: any; headers?: any; body?: any };
    response?: { status: number; statusText: string; headers?: any; body: any };
    extracted: Record<string, any>;
    error?: string;
    usedVariables?: VariableUse[];
    checks?: StepCheck[];
    template?: { pathParams?: any; queryParams?: any; headers?: any; body?: any };
}

export interface VariableUse {
    name: string;
    value: any;
    fromStepIndex?: number;
    fromStepName?: string;
    fromOperationId?: string;
    source?: ExtractSource;
    path?: string;
    usedIn: string[];
}

export interface StepCheck {
    label: string;
    passed: boolean;
    expected?: any;
    actual?: any;
}

export interface ChainRunResult {
    specId: string;
    envName: string;
    startedAt: string;
    finishedAt: string;
    passed: number;
    failed: number;
    errors: number;
    skipped: number;
    variables: Record<string, any>;
    results: ChainStepResult[];
}

export const chainApi = {
    /** operationIds empty → endpoints are picked automatically and the chain is auto-fixed */
    async plan(data: { specId: string; envName?: string; operationIds: string[]; mode: 'auto' | 'ai'; goal?: string }): Promise<ChainPlan> {
        const response = await apiClient.post('/chain/plan', data, { timeout: 120000 });
        return response.data;
    },

    async analyze(data: { specId: string; envName?: string; steps: ChainStep[] }): Promise<ChainAnalysis> {
        const response = await apiClient.post('/chain/analyze', data);
        return response.data;
    },

    /** With `fix` applies that one fix; without, applies every fix it can. */
    async fix(data: { specId: string; envName?: string; steps: ChainStep[]; fix?: ChainFix }): Promise<{ steps: ChainStep[]; applied: string[]; analysis: ChainAnalysis }> {
        const response = await apiClient.post('/chain/fix', data);
        return response.data;
    },

    async checkSelection(data: { specId: string; envName?: string; operationIds: string[] }): Promise<ChainAnalysis> {
        const response = await apiClient.post('/chain/check-selection', data);
        return response.data;
    },

    async run(data: {
        specId: string;
        envName: string;
        steps: ChainStep[];
        stopOnFailure?: boolean;
        timeoutMs?: number;
    }): Promise<ChainRunResult> {
        const response = await apiClient.post('/chain/run', data, { timeout: 600000 });
        return response.data;
    },
};

export default chainApi;
