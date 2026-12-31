import { TestCaseDefinition } from '../../domain/models/TestCaseDefinition';
import { TestResult, AggregatedStatus } from '../../domain/models/RunReport';

/**
 * Selection mode for choosing operations to test
 */
export type SelectionMode = 'single' | 'tag' | 'full';

/**
 * Selection criteria for operations
 */
export interface OperationSelection {
  mode: SelectionMode;
  operationIds?: string[]; // for mode='single'
  tags?: string[]; // for mode='tag'
}

/**
 * DTO for creating a run plan
 */
export interface PlanRunRequestDto {
  specId: string;
  envName: string;
  selection: OperationSelection;
}

/**
 * DTO for run plan response
 */
export interface PlanRunResponseDto {
  runId: string;
  specId: string;
  envName: string;
  operationCount: number;
  testCount: number;
  createdAt: string;
  status: string;
}

/**
 * DTO for run status response
 */
export interface RunStatusResponseDto {
  runId: string;
  specId: string;
  envName: string;
  status: string;
  operationCount: number;
  testCount: number;
  createdAt: string;
  tests?: TestCaseDefinition[];
}

/**
 * DTO for executing a run (Option 1: existing runId)
 */
export interface ExecuteRunByIdRequestDto {
  runId: string;
}

/**
 * DTO for executing a run (Option 2: plan + run)
 */
export interface ExecuteRunPlanAndRunRequestDto {
  specId: string;
  envName: string;
  selection: OperationSelection;
  // Optional per-operation overrides keyed by operationId
  operationOverrides?: Record<string, any>;
}

/**
 * Union type for execute run request
 */
export type ExecuteRunRequestDto = ExecuteRunByIdRequestDto | ExecuteRunPlanAndRunRequestDto;

/**
 * DTO for execute run response (run report)
 */
export interface ExecuteRunResponseDto {
  runId: string;
  specId: string;
  envName: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'aborted';
  total: number;
  passed: number;
  failed: number;
  errors: number;
  results: TestResult[];
  startedAt?: string;
  finishedAt?: string;
  aggregates?: AggregatedStatus;
}

/**
 * DTO for retrying failed tests
 */
export interface RetryFailedRequestDto {
  runId: string;
}

/**
 * DTO for retry failed response
 */
export interface RetryFailedResponseDto {
  runId: string;
  specId: string;
  envName: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'aborted';
  total: number;
  passed: number;
  failed: number;
  errors: number;
  results: TestResult[];
  startedAt?: string;
  finishedAt?: string;
  aggregates?: AggregatedStatus;
}
