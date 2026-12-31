import { TestCaseDefinition } from '../../domain/models/TestCaseDefinition';

/**
 * Selection criteria for test generation
 */
export interface TestGenerationSelection {
  mode: 'single' | 'tag' | 'full';
  operationIds?: string[];
  tags?: string[];
}

/**
 * Options for test generation
 */
export interface TestGenerationOptions {
  includeNegativeTests?: boolean;
  includeAuthTests?: boolean;
  includeBoundaryTests?: boolean;
  framework?: 'jest' | 'mocha';
  groupBy?: 'path' | 'tag' | 'operation';
}

/**
 * DTO for generating Axios tests request
 */
export interface GenerateTestsRequestDto {
  specId: string;
  selection: TestGenerationSelection;
  options?: TestGenerationOptions;
}

/**
 * Metadata about a generated test file
 */
export interface GeneratedTestFileMetadata {
  fileName: string;
  testCount: number;
  operationCount: number;
  describeBlocks: number;
}

/**
 * DTO for generated test suite response
 */
export interface GeneratedTestSuiteDto {
  code: string; // Jest + Axios test code as string
  metadata: GeneratedTestFileMetadata;
  testCases: TestCaseDefinition[];
  specId: string;
}

export default GenerateTestsRequestDto;
