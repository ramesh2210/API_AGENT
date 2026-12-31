import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { TestTemplateRepository } from '../../domain/repositories/TestTemplateRepository';
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation } from '../../domain/models/Operation';
import { TestCaseDefinition } from '../../domain/models/TestCaseDefinition';
import { NotFoundError } from '../../core/errors/NotFoundError';
import logger from '../../infrastructure/logging/Logger';
import { GeneratedTestSuiteDto, TestGenerationSelection, TestGenerationOptions } from '../../api/dto/testgen.dto';

/**
 * Phase 8: Generate Axios + Jest Test Code Use Case
 * 
 * Takes a spec and selection criteria, generates Jest+Axios test code
 * with describe/it blocks per path/tag with proper assertions.
 */
export async function generateAxiosTests(
  input: {
    specId: string;
    selection: TestGenerationSelection;
    options?: TestGenerationOptions;
  },
  specRepo: SpecRepository,
  testTemplateRepo: TestTemplateRepository
): Promise<GeneratedTestSuiteDto> {
  logger.info('Generating Axios tests', { specId: input.specId, selection: input.selection });

  // Fetch spec
  const spec = await specRepo.getById(input.specId);
  if (!spec) {
    throw new NotFoundError(`Spec with id ${input.specId} not found`);
  }

  // Select operations
  const selectedOps = selectOperations(spec, input.selection);
  if (selectedOps.length === 0) {
    throw new Error('No operations matched the selection criteria');
  }

  logger.info('Operations selected', { count: selectedOps.length });

  // Build test cases for each operation
  const allTestCases: TestCaseDefinition[] = [];
  for (const op of selectedOps) {
    const templates = await testTemplateRepo.getTemplatesForOperation(op.operationId);
    const withSpecId = templates.map(t => ({ ...t, specId: input.specId }));
    allTestCases.push(...withSpecId);
  }

  logger.info('Test cases generated', { count: allTestCases.length });

  // Generate Jest+Axios code
  const options = input.options || {};
  const code = buildTestCode(spec, selectedOps, allTestCases, options);

  const metadata = {
    fileName: `${spec.id}-tests.spec.ts`,
    testCount: allTestCases.length,
    operationCount: selectedOps.length,
    describeBlocks: selectedOps.length,
  };

  const result: GeneratedTestSuiteDto = {
    code,
    metadata,
    testCases: allTestCases,
    specId: input.specId,
  };

  logger.info('Test code generated successfully', { testCount: allTestCases.length });
  return result;
}

/**
 * Select operations based on selection criteria (single/tag/full)
 */
function selectOperations(spec: NormalizedSpec, selection: TestGenerationSelection): Operation[] {
  if (selection.mode === 'full') {
    return spec.operations;
  }

  if (selection.mode === 'tag') {
    if (!selection.tags || selection.tags.length === 0) {
      return [];
    }
    return spec.operations.filter(op => 
      op.tags.some(tag => selection.tags!.includes(tag))
    );
  }

  if (selection.mode === 'single') {
    if (!selection.operationIds || selection.operationIds.length === 0) {
      return [];
    }
    return spec.operations.filter(op => 
      selection.operationIds!.includes(op.operationId)
    );
  }

  return [];
}

/**
 * Build Jest+Axios test code as string
 */
function buildTestCode(
  spec: NormalizedSpec,
  operations: Operation[],
  testCases: TestCaseDefinition[],
  options: TestGenerationOptions
): string {
  const lines: string[] = [];

  // Header
  lines.push(`// Auto-generated test suite for: ${spec.title}`);
  lines.push(`// Generated on: ${new Date().toISOString()}`);
  lines.push(`// Spec Version: ${spec.version || 'unknown'}`);
  lines.push('');
  lines.push(`import axios from 'axios';`);
  lines.push('');

  // Setup
  lines.push(`describe('${spec.title} - API Tests', () => {`);
  lines.push(`  const baseUrl = process.env.API_BASE_URL || '${spec.servers[0] || 'http://localhost:3000'}';`);
  lines.push('');

  // Group by tag or path (default: tag)
  const groupBy = options.groupBy || 'tag';
  const grouped = groupOperations(operations, testCases, groupBy);

  for (const [groupName, groupOps] of Object.entries(grouped)) {
    lines.push(`  describe('${groupName}', () => {`);

    for (const op of groupOps) {
      const opTestCases = testCases.filter(tc => tc.operationId === op.operationId);
      
      for (const testCase of opTestCases) {
        lines.push(`    it('${testCase.name} - ${op.method} ${op.path}', async () => {`);
        lines.push(`      try {`);
        lines.push(`        const response = await axios({`);
        lines.push(`          method: '${op.method}',`);
        lines.push(`          url: \`\${baseUrl}${op.path}\`,`);
        
        // Add path params
        const pathParams = op.parameters.filter(p => p.in === 'path');
        if (pathParams.length > 0) {
          lines.push(`          // TODO: Replace path parameters`);
          for (const param of pathParams) {
            lines.push(`          // ${param.name}: 'TODO_${param.name.toUpperCase()}',`);
          }
        }

        // Add query params
        const queryParams = op.parameters.filter(p => p.in === 'query');
        if (queryParams.length > 0) {
          lines.push(`          params: {`);
          for (const param of queryParams) {
            lines.push(`            // ${param.name}: 'value',`);
          }
          lines.push(`          },`);
        }

        // Add request body if POST/PUT/PATCH
        if (['POST', 'PUT', 'PATCH'].includes(op.method) && testCase.payload) {
          lines.push(`          data: ${JSON.stringify(testCase.payload, null, 12)},`);
        } else if (['POST', 'PUT', 'PATCH'].includes(op.method)) {
          lines.push(`          data: {`);
          lines.push(`            // TODO: Add request body`);
          lines.push(`          },`);
        }

        lines.push(`        });`);
        lines.push('');
        lines.push(`        // Assert status code`);
        lines.push(`        expect(${JSON.stringify(testCase.expectedStatusCodes)}).toContain(response.status);`);
        lines.push(`      } catch (error: any) {`);
        lines.push(`        fail(\`Request failed: \${error.message}\`);`);
        lines.push(`      }`);
        lines.push(`    });`);
        lines.push('');
      }
    }

    lines.push(`  });`);
    lines.push('');
  }

  lines.push(`});`);

  return lines.join('\n');
}

/**
 * Group operations by tag or path
 */
function groupOperations(
  operations: Operation[],
  testCases: TestCaseDefinition[],
  groupBy: 'tag' | 'path' | 'operation'
): Record<string, Operation[]> {
  const grouped: Record<string, Operation[]> = {};

  for (const op of operations) {
    let key: string;

    if (groupBy === 'tag') {
      key = op.tags.length > 0 ? op.tags[0] : 'Uncategorized';
    } else if (groupBy === 'path') {
      key = op.path;
    } else {
      key = op.operationId;
    }

    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(op);
  }

  return grouped;
}

export default generateAxiosTests;
