/**
 * Data Transfer Objects for MCP Tool APIs.
 * Phase 10 - MCP Tool Integration (Hybrid Tool Surface)
 * 
 * These DTOs are used by HTTP endpoints that bridge to MCP tools.
 * MCP tools themselves call application use cases directly.
 */

// ========== List Operations ==========

export interface ListOperationsRequestDto {
  specId: string;
}

export interface OperationSummaryDto {
  operationId: string;
  method: string;
  path: string;
  summary?: string;
  description?: string;
  tags: string[];
}

export interface ListOperationsResponseDto {
  specId: string;
  operations: OperationSummaryDto[];
  count: number;
}

// ========== Plan API Run ==========

export type SelectionModeDto = 'single' | 'tag' | 'full';

export interface OperationSelectionDto {
  mode: SelectionModeDto;
  operationIds?: string[];
  tags?: string[];
}

export interface PlanRunRequestDto {
  specId: string;
  envName: string;
  selection: OperationSelectionDto;
}

export interface PlanRunResponseDto {
  runId: string;
  specId: string;
  envName: string;
  operationCount: number;
  testCount: number;
  summary: {
    selectedOperations: number;
    generatedTests: number;
    status: string;
  };
}

// ========== Execute Operation (Single) ==========

export interface ExecuteOperationOverridesDto {
  pathParams?: Record<string, string>;
  query?: Record<string, any>;
  headers?: Record<string, string>;
  body?: any;
  auth?: {
    username: string;
    password: string;
  };
}

export interface ExecuteOperationRequestDto {
  specId: string;
  envName: string;
  operationId: string;
  overrides?: ExecuteOperationOverridesDto;
}

export interface ExecuteOperationResponseDto {
  operationId: string;
  method: string;
  path: string;
  request: {
    url: string;
    method: string;
    headers?: Record<string, string>;
    params?: Record<string, any>;
    body?: any;
  };
  response: {
    status: number;
    statusText: string;
    headers?: Record<string, string>;
    body?: any;
  };
  timing: {
    durationMs: number;
  };
  result: 'success' | 'failed' | 'error';
}

// ========== Generate Axios Tests (MCP variant) ==========

export interface GenerateTestsSelectionDto {
  mode: 'single' | 'tag' | 'full';
  operationIds?: string[];
  tags?: string[];
}

export interface GenerateTestsOptionsDto {
  includeNegativeTests?: boolean;
  includeAuthTests?: boolean;
  includeBoundaryTests?: boolean;
  framework?: 'jest' | 'mocha';
  groupBy?: 'path' | 'tag' | 'operation';
}

export interface GenerateAxiosTestsRequestDto {
  specId: string;
  selection: GenerateTestsSelectionDto;
  options?: GenerateTestsOptionsDto;
}

export interface GenerateAxiosTestsResponseDto {
  specId: string;
  code: string;
  metadata: {
    fileName: string;
    testCount: number;
    operationCount: number;
    describeBlocks: number;
  };
  testCases: Array<{
    operationId: string;
    testName: string;
    type: string;
    expectedStatusCodes: number[];
  }>;
}
