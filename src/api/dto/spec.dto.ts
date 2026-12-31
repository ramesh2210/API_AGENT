/**
 * DTOs for Spec API endpoints
 */

// Import Spec
export interface ImportSpecRequestDto {
  source: {
    type: 'url' | 'file' | 'git' | 'content';
    url?: string;
    path?: string;
    repo?: string;
    ref?: string;
    filePath?: string;
    headers?: Record<string, string>;
    content?: string; // Raw YAML/JSON content for direct ingestion
  };
}

export interface ImportSpecResponseDto {
  specId: string;
  title: string;
  version: string | undefined;
  operationCount: number;
}

// Validate Spec
export interface ValidateSpecRequestDto {
  specId?: string; // validate by ID
  content?: string; // or validate raw content
}

export interface ValidationIssueDto {
  severity: 'error' | 'warning';
  path: string;
  message: string;
}

export interface ValidateSpecResponseDto {
  valid: boolean;
  issues: ValidationIssueDto[];
}

// Get Spec Metadata
export interface SpecMetadataDto {
  id: string;
  title: string;
  version: string | undefined;
  description?: string;
  servers: string[];
  tags: string[];
  operationCount: number;
  createdAt: string;
  updatedAt?: string;
}

// List Operations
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
}

// Tag Summaries
export interface TagSummaryDto {
  name: string;
  operationCount: number;
  operations: string[]; // operationIds
}

export interface ListTagsResponseDto {
  specId: string;
  tags: TagSummaryDto[];
}
