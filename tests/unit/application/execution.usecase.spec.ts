import { planRun } from '../../../src/application/execution/planRun.usecase';
import { getRunStatus } from '../../../src/application/execution/getRunStatus.usecase';
import { InMemorySpecRepository } from '../../../src/infrastructure/persistence/InMemorySpecRepository';
import { InMemoryEnvironmentRepository } from '../../../src/infrastructure/persistence/InMemoryEnvironmentRepository';
import { InMemoryRunPlanRepository } from '../../../src/infrastructure/persistence/InMemoryRunPlanRepository';
import { InMemoryTestTemplateRepository } from '../../../src/infrastructure/persistence/InMemoryTestTemplateRepository';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../../src/domain/models/EnvironmentConfig';
import { Operation } from '../../../src/domain/models/Operation';

describe('Execution Use Cases - Phase 6', () => {
  let specRepo: InMemorySpecRepository;
  let envRepo: InMemoryEnvironmentRepository;
  let runPlanRepo: InMemoryRunPlanRepository;
  let testTemplateRepo: InMemoryTestTemplateRepository;
  let testSpecId: string;
  let testEnvName: string;

  beforeEach(async () => {
    specRepo = new InMemorySpecRepository();
    envRepo = new InMemoryEnvironmentRepository();
    runPlanRepo = new InMemoryRunPlanRepository();
    testTemplateRepo = new InMemoryTestTemplateRepository();

    // Create a test spec with operations
    const testOperations: Operation[] = [
      {
        operationId: 'GET_/users',
        method: 'GET',
        path: '/users',
        tags: ['users'],
        summary: 'List users',
        parameters: [],
        responses: [],
      },
      {
        operationId: 'POST_/users',
        method: 'POST',
        path: '/users',
        tags: ['users'],
        summary: 'Create user',
        parameters: [],
        responses: [],
      },
      {
        operationId: 'GET_/orders',
        method: 'GET',
        path: '/orders',
        tags: ['orders'],
        summary: 'List orders',
        parameters: [],
        responses: [],
      },
    ];

    const testSpec: NormalizedSpec = {
      id: 'spec_test_001',
      title: 'Test API',
      version: '1.0.0',
      servers: ['https://api.test.com'],
      operations: testOperations,
      tags: ['users', 'orders'],
      createdAt: new Date().toISOString(),
    };
    await specRepo.save(testSpec);
    testSpecId = testSpec.id;

    // Create a test environment
    const testEnv: EnvironmentConfig = {
      id: 'env_test_001',
      specId: testSpecId,
      name: 'qa',
      baseUrl: 'https://qa.api.test.com',
      defaultHeaders: {},
      createdAt: new Date().toISOString(),
      deleted: false,
    };
    await envRepo.create(testEnv);
    testEnvName = testEnv.name;
  });

  describe('planRun', () => {
    it('should create run plan with full selection', async () => {
      const result = await planRun(
        {
          specId: testSpecId,
          envName: testEnvName,
          selection: { mode: 'full' },
        },
        specRepo,
        envRepo,
        runPlanRepo,
        testTemplateRepo
      );

      expect(result).toBeDefined();
      expect(result.runId).toBeDefined();
      expect(result.specId).toBe(testSpecId);
      expect(result.envName).toBe(testEnvName);
      expect(result.tests).toBeDefined();
      expect(result.tests.length).toBeGreaterThan(0);
      expect(result.status).toBe('planned');
      // Each operation gets 3 templates (happy, validation, auth) = 3 ops * 3 templates = 9 tests
      expect(result.tests.length).toBe(3); // happy path only by default (negative/auth tests are opt-in)
    });

    it('should create run plan with tag selection', async () => {
      const result = await planRun(
        {
          specId: testSpecId,
          envName: testEnvName,
          selection: { mode: 'tag', tags: ['users'] },
        },
        specRepo,
        envRepo,
        runPlanRepo,
        testTemplateRepo
      );

      expect(result).toBeDefined();
      expect(result.tests.length).toBe(2); // 2 user operations, happy path only by default
      // Verify all tests are for user operations
      const operationIds = new Set(result.tests.map(t => t.operationId));
      expect(operationIds.has('GET_/users')).toBe(true);
      expect(operationIds.has('POST_/users')).toBe(true);
      expect(operationIds.has('GET_/orders')).toBe(false);
    });

    it('should create run plan with single operation selection', async () => {
      const result = await planRun(
        {
          specId: testSpecId,
          envName: testEnvName,
          selection: { mode: 'single', operationIds: ['GET_/users'] },
        },
        specRepo,
        envRepo,
        runPlanRepo,
        testTemplateRepo
      );

      expect(result).toBeDefined();
      expect(result.tests.length).toBe(1); // 1 operation, happy path only by default
      expect(result.tests.every(t => t.operationId === 'GET_/users')).toBe(true);
    });

    it('should throw error if spec does not exist', async () => {
      await expect(
        planRun(
          {
            specId: 'non-existent-spec',
            envName: testEnvName,
            selection: { mode: 'full' },
          },
          specRepo,
          envRepo,
          runPlanRepo,
          testTemplateRepo
        )
      ).rejects.toThrow('not found');
    });

    it('should throw error if environment does not exist', async () => {
      await expect(
        planRun(
          {
            specId: testSpecId,
            envName: 'non-existent-env',
            selection: { mode: 'full' },
          },
          specRepo,
          envRepo,
          runPlanRepo,
          testTemplateRepo
        )
      ).rejects.toThrow('not found');
    });

    it('should throw error if no operations match selection', async () => {
      await expect(
        planRun(
          {
            specId: testSpecId,
            envName: testEnvName,
            selection: { mode: 'tag', tags: ['non-existent-tag'] },
          },
          specRepo,
          envRepo,
          runPlanRepo,
          testTemplateRepo
        )
      ).rejects.toThrow('No operations matched');
    });
  });

  describe('getRunStatus', () => {
    it('should retrieve run status', async () => {
      // First create a run plan
      const runPlan = await planRun(
        {
          specId: testSpecId,
          envName: testEnvName,
          selection: { mode: 'full' },
        },
        specRepo,
        envRepo,
        runPlanRepo,
        testTemplateRepo
      );

      // Then retrieve it
      const result = await getRunStatus(runPlan.runId, runPlanRepo);

      expect(result).toBeDefined();
      expect(result.runId).toBe(runPlan.runId);
      expect(result.specId).toBe(testSpecId);
      expect(result.envName).toBe(testEnvName);
      expect(result.status).toBe('planned');
      expect(result.tests.length).toBe(3);
    });

    it('should throw error if run does not exist', async () => {
      await expect(getRunStatus('non-existent-run', runPlanRepo)).rejects.toThrow('not found');
    });
  });
});
