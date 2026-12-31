import { executeRun } from '../../../src/application/execution/executeRun.usecase';
import { InMemorySpecRepository } from '../../../src/infrastructure/persistence/InMemorySpecRepository';
import { InMemoryEnvironmentRepository } from '../../../src/infrastructure/persistence/InMemoryEnvironmentRepository';
import { InMemoryRunPlanRepository } from '../../../src/infrastructure/persistence/InMemoryRunPlanRepository';
import { InMemoryRunReportRepository } from '../../../src/infrastructure/persistence/InMemoryRunReportRepository';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../../src/domain/models/EnvironmentConfig';
import { RunPlan } from '../../../src/domain/models/RunPlan';
import { Operation } from '../../../src/domain/models/Operation';
import { TestCaseDefinition } from '../../../src/domain/models/TestCaseDefinition';

// Mock the AxiosExecutionAdapter
jest.mock('../../../src/infrastructure/http/AxiosExecutionAdapter', () => ({
  executeOperation: jest.fn(),
}));

import { executeOperation } from '../../../src/infrastructure/http/AxiosExecutionAdapter';

describe('Execute Run Use Case - Phase 7', () => {
  let specRepo: InMemorySpecRepository;
  let envRepo: InMemoryEnvironmentRepository;
  let runPlanRepo: InMemoryRunPlanRepository;
  let runReportRepo: InMemoryRunReportRepository;
  let testSpecId: string;
  let testEnvName: string;
  let testRunId: string;

  beforeEach(async () => {
    specRepo = new InMemorySpecRepository();
    envRepo = new InMemoryEnvironmentRepository();
    runPlanRepo = new InMemoryRunPlanRepository();
    runReportRepo = new InMemoryRunReportRepository();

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
    ];

    const testSpec: NormalizedSpec = {
      id: 'spec_test_001',
      title: 'Test API',
      version: '1.0.0',
      servers: ['https://api.test.com'],
      operations: testOperations,
      tags: ['users'],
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

    // Create a test run plan with test cases
    const testCases: TestCaseDefinition[] = [
      {
        id: 'test_001',
        specId: testSpecId,
        operationId: 'GET_/users',
        name: 'Happy path test',
        type: 'happy',
        expectedStatusCodes: [200, 201],
        payloadStrategy: 'example',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'test_002',
        specId: testSpecId,
        operationId: 'POST_/users',
        name: 'Happy path test',
        type: 'happy',
        expectedStatusCodes: [200, 201],
        payloadStrategy: 'example',
        payload: { name: 'Test User', email: 'test@example.com' },
        createdAt: new Date().toISOString(),
      },
    ];

    const runPlan: RunPlan = {
      runId: 'run_test_001',
      specId: testSpecId,
      envName: testEnvName,
      tests: testCases,
      createdAt: new Date().toISOString(),
      status: 'planned',
    };
    await runPlanRepo.save(runPlan);
    testRunId = runPlan.runId;

    // Reset mocks
    jest.clearAllMocks();
  });

  describe('executeRun', () => {
    it('should execute run by runId and create report with passing tests', async () => {
      // Mock successful HTTP responses
      (executeOperation as jest.Mock)
        .mockResolvedValueOnce({
          status: 200,
          statusText: 'OK',
          headers: {},
          body: { users: [] },
          durationMs: 150,
          request: { url: 'https://qa.api.test.com/users', method: 'GET' },
        })
        .mockResolvedValueOnce({
          status: 201,
          statusText: 'Created',
          headers: {},
          body: { id: '123', name: 'Test User' },
          durationMs: 200,
          request: { url: 'https://qa.api.test.com/users', method: 'POST' },
        });

      const report = await executeRun(
        { runId: testRunId },
        specRepo,
        envRepo,
        runPlanRepo,
        runReportRepo
      );

      expect(report).toBeDefined();
      expect(report.runId).toBe(testRunId);
      expect(report.total).toBe(2);
      expect(report.passed).toBe(2);
      expect(report.failed).toBe(0);
      expect(report.errors).toBe(0);
      expect(report.results).toHaveLength(2);
      expect(report.results[0].passed).toBe(true);
      expect(report.results[1].passed).toBe(true);
    });

    it('should mark tests as failed when status does not match', async () => {
      // Mock HTTP responses with unexpected status
      (executeOperation as jest.Mock)
        .mockResolvedValueOnce({
          status: 404,
          statusText: 'Not Found',
          headers: {},
          body: {},
          durationMs: 100,
          request: { url: 'https://qa.api.test.com/users', method: 'GET' },
        })
        .mockResolvedValueOnce({
          status: 400,
          statusText: 'Bad Request',
          headers: {},
          body: { error: 'Invalid data' },
          durationMs: 150,
          request: { url: 'https://qa.api.test.com/users', method: 'POST' },
        });

      const report = await executeRun(
        { runId: testRunId },
        specRepo,
        envRepo,
        runPlanRepo,
        runReportRepo
      );

      expect(report.total).toBe(2);
      expect(report.passed).toBe(0);
      expect(report.failed).toBe(2);
      expect(report.errors).toBe(0);
      expect(report.results[0].passed).toBe(false);
      expect(report.results[0].statusCode).toBe(404);
      expect(report.results[1].passed).toBe(false);
      expect(report.results[1].statusCode).toBe(400);
    });

    it('should mark tests as error when execution throws exception', async () => {
      // Mock HTTP call throwing error
      (executeOperation as jest.Mock)
        .mockRejectedValueOnce(new Error('Network timeout'))
        .mockResolvedValueOnce({
          status: 200,
          statusText: 'OK',
          headers: {},
          body: {},
          durationMs: 100,
          request: { url: 'https://qa.api.test.com/users', method: 'POST' },
        });

      const report = await executeRun(
        { runId: testRunId },
        specRepo,
        envRepo,
        runPlanRepo,
        runReportRepo
      );

      expect(report.total).toBe(2);
      expect(report.passed).toBe(1);
      expect(report.failed).toBe(0);
      expect(report.errors).toBe(1);
      expect(report.results[0].passed).toBe(false);
      expect(report.results[0].error).toBe('Network timeout');
      expect(report.results[1].passed).toBe(true);
    });

    it('should throw error if runId does not exist', async () => {
      await expect(
        executeRun(
          { runId: 'non-existent-run' },
          specRepo,
          envRepo,
          runPlanRepo,
          runReportRepo
        )
      ).rejects.toThrow('not found');
    });

    it('should throw error if spec does not exist', async () => {
      // Create a run plan with invalid specId
      const invalidRunPlan: RunPlan = {
        runId: 'run_invalid',
        specId: 'invalid-spec',
        envName: testEnvName,
        tests: [],
        createdAt: new Date().toISOString(),
        status: 'planned',
      };
      await runPlanRepo.save(invalidRunPlan);

      await expect(
        executeRun(
          { runId: 'run_invalid' },
          specRepo,
          envRepo,
          runPlanRepo,
          runReportRepo
        )
      ).rejects.toThrow('Spec with id invalid-spec not found');
    });

    it('should throw error if environment does not exist', async () => {
      // Create a run plan with invalid envName
      const invalidRunPlan: RunPlan = {
        runId: 'run_invalid_env',
        specId: testSpecId,
        envName: 'non-existent-env',
        tests: [],
        createdAt: new Date().toISOString(),
        status: 'planned',
      };
      await runPlanRepo.save(invalidRunPlan);

      await expect(
        executeRun(
          { runId: 'run_invalid_env' },
          specRepo,
          envRepo,
          runPlanRepo,
          runReportRepo
        )
      ).rejects.toThrow('Environment non-existent-env not found');
    });

    it('should update run plan status to running then completed', async () => {
      (executeOperation as jest.Mock).mockResolvedValue({
        status: 200,
        statusText: 'OK',
        headers: {},
        body: {},
        durationMs: 100,
        request: { url: 'https://qa.api.test.com/users', method: 'GET' },
      });

      await executeRun(
        { runId: testRunId },
        specRepo,
        envRepo,
        runPlanRepo,
        runReportRepo
      );

      const updatedPlan = await runPlanRepo.getById(testRunId);
      expect(updatedPlan?.status).toBe('completed');
    });

    it('should update run plan status to failed if errors occur', async () => {
      (executeOperation as jest.Mock).mockRejectedValue(new Error('Server error'));

      await executeRun(
        { runId: testRunId },
        specRepo,
        envRepo,
        runPlanRepo,
        runReportRepo
      );

      const updatedPlan = await runPlanRepo.getById(testRunId);
      expect(updatedPlan?.status).toBe('failed');
    });
  });
});
