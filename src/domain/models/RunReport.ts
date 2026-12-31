export interface TestResult {
  testId: string; // corresponds to TestCaseDefinition.id
  operationId: string;
  passed: boolean;
  statusCode?: number;
  expectedStatusCodes?: number[]; // what the test accepted as a pass
  testName?: string; // e.g. "Happy Path", "Validation Error"
  error?: string;
  durationMs?: number;
  request?: any;
  response?: any;
}

export interface AggregatedStatus {
  byTag: Record<string, { total: number; passed: number; failed: number; errors: number }>;
  byMethod: Record<string, { total: number; passed: number; failed: number; errors: number }>;
  byPath: Record<string, { total: number; passed: number; failed: number; errors: number }>;
}

export interface RunReport {
  runId: string;
  specId: string;
  envName: string;
  total: number;
  passed: number;
  failed: number;
  errors: number;
  results: TestResult[];
  startedAt?: string;
  finishedAt?: string;
  aggregates?: AggregatedStatus;
}

export default RunReport;
