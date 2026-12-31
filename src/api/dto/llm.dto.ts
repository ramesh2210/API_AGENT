/**
 * Data Transfer Objects for LLM-assisted payload building APIs.
 * Phase 9 - LLM-Assisted Payload Builder
 */

export type PayloadBuildMode = 'schema-only' | 'schema-with-llm';

export interface BuildPayloadHintsDto {
  locale?: string;
  domain?: string;
  [key: string]: any;
}

export interface BuildPayloadRequestDto {
  specId: string;
  operationId: string;
  mode: PayloadBuildMode;
  hints?: BuildPayloadHintsDto;
}

export interface PayloadSourceDto {
  type: 'schema-example' | 'schema-default' | 'schema-placeholder' | 'llm-assisted';
  details?: string;
}

export interface MissingFieldDto {
  field: string;
  path: string;
  schemaType?: string;
}

export interface BuildPayloadMetadataDto {
  operationId: string;
  method: string;
  path: string;
  contentType?: string;
  missingFields?: MissingFieldDto[];
  llmUsed: boolean;
}

export interface BuildPayloadResponseDto {
  payload: any;
  pathParams?: Record<string, string>; // LLM-suggested path parameter values
  queryParams?: Record<string, any>; // Suggested query parameter values
  source: PayloadSourceDto;
  metadata: BuildPayloadMetadataDto;
}

/**
 * Future: Suggest additional test cases using LLM.
 * Not implemented in Phase 9 initial release.
 */
export interface SuggestTestsRequestDto {
  specId: string;
  operationId: string;
  includeEdgeCases?: boolean;
  includeSecurityTests?: boolean;
}

export interface SuggestedTestCaseDto {
  name: string;
  type: string;
  description: string;
  expectedStatusCode: number;
  payload?: any;
}

export interface SuggestTestsResponseDto {
  operationId: string;
  suggestedTests: SuggestedTestCaseDto[];
  metadata: {
    llmModel?: string;
    generatedAt: string;
  };
}
