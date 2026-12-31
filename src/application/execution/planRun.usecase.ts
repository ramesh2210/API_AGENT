import { RunPlan } from '../../domain/models/RunPlan';
import { Operation } from '../../domain/models/Operation';
import { TestCaseDefinition } from '../../domain/models/TestCaseDefinition';
import SpecRepository from '../../domain/repositories/SpecRepository';
import EnvironmentRepository from '../../domain/repositories/EnvironmentRepository';
import RunPlanRepository from '../../domain/repositories/RunPlanRepository';
import TestTemplateRepository from '../../domain/repositories/TestTemplateRepository';
import { NotFoundError } from '../../core/errors/NotFoundError';
import { generateId } from '../../utils/idGenerator';
import logger from '../../infrastructure/logging/Logger';

export type SelectionMode = 'single' | 'tag' | 'full';

export interface OperationSelection {
  mode: SelectionMode;
  operationIds?: string[];
  tags?: string[];
}

export interface PlanRunInput {
  specId: string;
  envName: string;
  selection: OperationSelection;
  /** Which extra test types to generate (happy path is always included) */
  options?: {
    includeNegativeTests?: boolean;
    includeAuthTests?: boolean;
  };
}

/**
 * Use case: Plan a test run
 * - Fetch spec and operations
 * - Select operations based on criteria
 * - Generate test case definitions using templates
 * - Persist run plan
 */
export async function planRun(
  input: PlanRunInput,
  specRepo: SpecRepository,
  envRepo: EnvironmentRepository,
  runPlanRepo: RunPlanRepository,
  testTemplateRepo: TestTemplateRepository
): Promise<RunPlan> {
  logger.info('Planning test run', { specId: input.specId, envName: input.envName, selection: input.selection });

  // 1. Verify spec exists
  const spec = await specRepo.getById(input.specId);
  if (!spec) {
    throw new NotFoundError(`Spec with id ${input.specId} not found`);
  }

  // 2. Verify environment exists
  const envs = await envRepo.listBySpec(input.specId);
  const env = envs.find(e => e.name === input.envName);
  if (!env) {
    throw new NotFoundError(`Environment with name '${input.envName}' not found for spec ${input.specId}`);
  }

  // 3. Select operations based on selection criteria
  const selectedOps = selectOperations(spec.operations, input.selection);
  if (selectedOps.length === 0) {
    throw new Error('No operations matched the selection criteria');
  }

  logger.info('Operations selected', { count: selectedOps.length, specId: input.specId });

  // 4. Generate test case definitions for each operation
  const allTests: TestCaseDefinition[] = [];
  for (const op of selectedOps) {
    const templates = await testTemplateRepo.getTemplatesForOperation(op.operationId, input.specId, {
      operation: op,
      includeNegativeTests: !!input.options?.includeNegativeTests,
      includeAuthTests: !!input.options?.includeAuthTests,
    });
    // Make sure every test case is tied to its operation and has a unique id
    templates.forEach((t, i) => {
      allTests.push({
        ...t,
        operationId: t.operationId || op.operationId,
        specId: t.specId || input.specId,
        id: t.id || `${op.operationId}_${t.type || t.name || 'test'}_${i}`,
      });
    });
  }

  logger.info('Test cases generated', { testCount: allTests.length, operationCount: selectedOps.length });

  // 5. Create and persist run plan
  const runPlan: RunPlan = {
    runId: generateId('run'),
    specId: input.specId,
    envName: input.envName,
    tests: allTests,
    createdAt: new Date().toISOString(),
    status: 'planned',
  };

  const saved = await runPlanRepo.save(runPlan);
  logger.info('Run plan created', { runId: saved.runId, testCount: allTests.length });

  return saved;
}

/**
 * Select operations based on selection criteria
 */
function selectOperations(operations: Operation[], selection: OperationSelection): Operation[] {
  switch (selection.mode) {
    case 'single':
      if (!selection.operationIds || selection.operationIds.length === 0) {
        return [];
      }
      // Case-insensitive comparison for operationIds (normalized IDs are lowercase)
      const normalizedIds = selection.operationIds.map(id => id.toLowerCase());
      return operations.filter(op => normalizedIds.includes(op.operationId.toLowerCase()));

    case 'tag':
      if (!selection.tags || selection.tags.length === 0) {
        return [];
      }
      return operations.filter(op => {
        if (!op.tags || op.tags.length === 0) return false;
        return op.tags.some(tag => selection.tags!.includes(tag));
      });

    case 'full':
      return operations;

    default:
      return [];
  }
}
