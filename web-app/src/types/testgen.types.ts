// Types for Test Generation API

export interface TestGenerationSelection {
    mode: 'single' | 'tag' | 'full';
    operationIds?: string[];
    tags?: string[];
}

export interface TestGenerationOptions {
    includeNegativeTests?: boolean;
    includeAuthTests?: boolean;
    includeBoundaryTests?: boolean;
    includeValidationTests?: boolean;
    framework?: 'jest' | 'mocha';
    groupBy?: 'path' | 'tag' | 'operation';
}

export interface GenerateTestsRequest {
    specId: string;
    selection: TestGenerationSelection;
    options?: TestGenerationOptions;
}

export interface GeneratedTestFileMetadata {
    fileName: string;
    testCount: number;
    operationCount: number;
    describeBlocks: number;
}

export interface GeneratedTestSuite {
    code: string;
    metadata: GeneratedTestFileMetadata;
    testCases: any[];
    specId: string;
}

// Types for LLM Payload Builder API

export type PayloadBuildMode = 'schema-only' | 'schema-with-llm';

export interface BuildPayloadHints {
    locale?: string;
    domain?: string;
    context?: string;
    [key: string]: any;
}

export interface BuildPayloadRequest {
    specId: string;
    operationId: string;
    mode: PayloadBuildMode;
    hints?: BuildPayloadHints;
}

export interface PayloadSource {
    type: 'schema-example' | 'schema-default' | 'schema-placeholder' | 'llm-assisted';
    details?: string;
}

export interface MissingField {
    field: string;
    path: string;
    schemaType?: string;
}

export interface BuildPayloadMetadata {
    operationId: string;
    method: string;
    path: string;
    contentType?: string;
    missingFields?: MissingField[];
    llmUsed: boolean;
}

export interface BuildPayloadResponse {
    payload: any;
    pathParams?: Record<string, string>; // LLM-suggested path parameter values
    queryParams?: Record<string, string>; // LLM-suggested query parameter values
    source: PayloadSource;
    metadata: BuildPayloadMetadata;
}

// ============================================
// Batch Payload Generation Types
// ============================================

export interface BatchGeneratePayloadsRequest {
    specId: string;
    operationIds: string[];
    mode: PayloadBuildMode;
    hints?: BuildPayloadHints;
}

export interface BatchPayloadResult {
    operationId: string;
    success: boolean;
    output?: BuildPayloadResponse;
    error?: string;
}

export interface BatchGeneratePayloadsResponse {
    specId: string;
    results: BatchPayloadResult[];
    summary: {
        total: number;
        succeeded: number;
        failed: number;
    };
}

// ============================================
// Feature Files Generation Types
// ============================================

export interface FeatureFileOutput {
    filename: string;
    content: string;
    operationCount: number;
    scenarioCount: number;
}

export interface FeatureFilesRequest {
    specId: string;
    options?: {
        groupBy?: 'tag' | 'path' | 'operation';
        includeBackground?: boolean;
        includeDataTables?: boolean;
    };
}

export interface FeatureFilesResponse {
    specId: string;
    features: FeatureFileOutput[];
    framework: string;
    instructions: {
        setup: string;
        runner: string;
    };
}

// ============================================
// Step Definitions Generation Types
// ============================================

export interface StepDefinitionsRequest {
    specId: string;
    options?: {
        language: 'typescript' | 'java';
        packageName?: string;
    };
}

export interface StepDefinitionsOutput {
    filename: string;
    content: string;
    language: 'typescript' | 'java';
    stepCount: number;
}

export interface StepDefinitionsResponse {
    specId: string;
    stepDefinitions: StepDefinitionsOutput;
    instructions: {
        setup: string;
    };
}

// ============================================
// TypeScript Types Generation Types
// ============================================

export interface TypeScriptTypesRequest {
    specId: string;
    options?: {
        useTypeAliases?: boolean;
        allOptional?: boolean;
        includeJsDoc?: boolean;
        generateZodSchemas?: boolean;
        outputMode?: 'single' | 'multiple';
    };
}

export interface TypeScriptTypeOutput {
    name: string;
    code: string;
    schemaName: string;
}

export interface TypeScriptTypesResponse {
    specId: string;
    types: TypeScriptTypeOutput[];
    indexFile: string;
    totalCount: number;
    language: string;
    instructions: {
        setup: string;
        usage: string;
    };
}

// ============================================
// Java POJOs Generation Types
// ============================================

export interface JavaPojosRequest {
    specId: string;
    selection: TestGenerationSelection;
    options?: TestGenerationOptions;
}

export interface JavaPojosResponse {
    testCode: string;
    pojos: Record<string, string>;
    framework: string;
    language: string;
    instructions: {
        dependencies: string[];
        setup: string;
    };
}




