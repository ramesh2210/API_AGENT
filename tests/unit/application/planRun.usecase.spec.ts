import { planRun } from '../../../src/application/execution/planRun.usecase';
import { SpecRepository } from '../../../src/domain/repositories/SpecRepository';
import { EnvironmentRepository } from '../../../src/domain/repositories/EnvironmentRepository';
import { RunPlanRepository } from '../../../src/domain/repositories/RunPlanRepository';
import { TestTemplateRepository } from '../../../src/domain/repositories/TestTemplateRepository';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../../src/domain/models/EnvironmentConfig';
import { RunPlan } from '../../../src/domain/models/RunPlan';

/**
 * Phase 12: Unit tests for planRun use case
 */

describe('planRun.usecase', () => {
  let mockSpecRepo: jest.Mocked<SpecRepository>;
  let mockEnvRepo: jest.Mocked<EnvironmentRepository>;
  let mockRunPlanRepo: jest.Mocked<RunPlanRepository>;
  let mockTestTemplateRepo: jest.Mocked<TestTemplateRepository>;

  const mockSpec: NormalizedSpec = {
    id: 'spec-123',
    title: 'Pet Store API',
    version: '1.0.0',
    servers: ['https://api.example.com'],
    tags: [],
    createdAt: new Date().toISOString(),
    operations: [
      {
        operationId: 'getPets',
        method: 'GET',
        path: '/pets',
        tags: ['pet'],
        summary: 'List all pets',
        parameters: [],
        requestBody: null,
        responses: [],
        security: [],
      },
      {
        operationId: 'createPet',
        method: 'POST',
        path: '/pets',
        tags: ['pet'],
        summary: 'Create a pet',
        parameters: [],
        requestBody: {
          contentType: 'application/json',
          schema: { type: 'object' },
        },
        responses: [],
        security: [],
      },
      {
        operationId: 'getOrders',
        method: 'GET',
        path: '/orders',
        tags: ['store'],
        summary: 'List orders',
        parameters: [],
        requestBody: null,
        responses: [],
        security: [],
      },
    ],
  };

  const mockEnv: EnvironmentConfig = {
    id: 'env-123',
    specId: 'spec-123',
    name: 'dev',
    baseUrl: 'https://dev.api.example.com',
    defaultHeaders: {},
    authConfig: { type: 'none' },
    createdAt: new Date().toISOString(),
  };

  beforeEach(() => {
    // Mock SpecRepository
    mockSpecRepo = {
      save: jest.fn(),
      getById: jest.fn().mockResolvedValue(mockSpec),
      list: jest.fn(),
      delete: jest.fn(),
    };

    // Mock EnvironmentRepository
    mockEnvRepo = {
      create: jest.fn(),
      getById: jest.fn(),
      findBySpecAndName: jest.fn().mockResolvedValue(mockEnv),
      listBySpec: jest.fn().mockResolvedValue([mockEnv]),
      update: jest.fn(),
      delete: jest.fn(),
    };

    // Mock RunPlanRepository
    mockRunPlanRepo = {
      save: jest.fn().mockImplementation((plan: RunPlan) => Promise.resolve(plan)),
      getById: jest.fn(),
      update: jest.fn(),
      listBySpec: jest.fn(),
    };

    // Mock TestTemplateRepository
    mockTestTemplateRepo = {
      getTemplatesForOperation: jest.fn().mockResolvedValue([
        {
          name: 'happy-path',
          description: 'Happy path test',
          expectedStatusCodes: [200],
          payloadStrategy: 'schema-based',
        },
        {
          name: 'validation-error',
          description: 'Validation error test',
          expectedStatusCodes: [400],
          payloadStrategy: 'invalid',
        },
      ]),
    };
  });

  describe('mode: full', () => {
    it('should plan run with all operations', async () => {
      const result = await planRun(
        {
          specId: 'spec-123',
          envName: 'dev',
          selection: { mode: 'full' },
        },
        mockSpecRepo,
        mockEnvRepo,
        mockRunPlanRepo,
        mockTestTemplateRepo
      );

      expect(result).toBeDefined();
      expect(result.specId).toBe('spec-123');
      expect(result.envName).toBe('dev');
      expect(result.tests.length).toBe(6); // 3 operations × 2 templates
      expect(mockRunPlanRepo.save).toHaveBeenCalledTimes(1);
    });
  });

  describe('mode: tag', () => {
    it('should plan run with operations matching tags', async () => {
      const result = await planRun(
        {
          specId: 'spec-123',
          envName: 'dev',
          selection: { mode: 'tag', tags: ['pet'] },
        },
        mockSpecRepo,
        mockEnvRepo,
        mockRunPlanRepo,
        mockTestTemplateRepo
      );

      expect(result).toBeDefined();
      expect(result.tests.length).toBe(4); // 2 pet operations × 2 templates
      expect(result.tests.every((t) => ['getPets', 'createPet'].includes(t.operationId))).toBe(true);
    });

    it('should handle multiple tags', async () => {
      const result = await planRun(
        {
          specId: 'spec-123',
          envName: 'dev',
          selection: { mode: 'tag', tags: ['pet', 'store'] },
        },
        mockSpecRepo,
        mockEnvRepo,
        mockRunPlanRepo,
        mockTestTemplateRepo
      );

      expect(result.tests.length).toBe(6); // All 3 operations × 2 templates
    });
  });

  describe('mode: single', () => {
    it('should plan run with selected operations', async () => {
      const result = await planRun(
        {
          specId: 'spec-123',
          envName: 'dev',
          selection: { mode: 'single', operationIds: ['getPets'] },
        },
        mockSpecRepo,
        mockEnvRepo,
        mockRunPlanRepo,
        mockTestTemplateRepo
      );

      expect(result).toBeDefined();
      expect(result.tests.length).toBe(2); // 1 operation × 2 templates
      expect(result.tests.every((t) => t.operationId === 'getPets')).toBe(true);
    });

    it('should handle case-insensitive operation IDs', async () => {
      const result = await planRun(
        {
          specId: 'spec-123',
          envName: 'dev',
          selection: { mode: 'single', operationIds: ['getpets'] }, // lowercase
        },
        mockSpecRepo,
        mockEnvRepo,
        mockRunPlanRepo,
        mockTestTemplateRepo
      );

      expect(result.tests.length).toBe(2);
      expect(result.tests.every((t) => t.operationId === 'getPets')).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should throw NotFoundError when spec not found', async () => {
      mockSpecRepo.getById.mockResolvedValue(null);

      await expect(
        planRun(
          {
            specId: 'nonexistent',
            envName: 'dev',
            selection: { mode: 'full' },
          },
          mockSpecRepo,
          mockEnvRepo,
          mockRunPlanRepo,
          mockTestTemplateRepo
        )
      ).rejects.toThrow('Spec with id nonexistent not found');
    });

    it('should throw NotFoundError when environment not found', async () => {
      mockEnvRepo.listBySpec.mockResolvedValue([]);

      await expect(
        planRun(
          {
            specId: 'spec-123',
            envName: 'nonexistent',
            selection: { mode: 'full' },
          },
          mockSpecRepo,
          mockEnvRepo,
          mockRunPlanRepo,
          mockTestTemplateRepo
        )
      ).rejects.toThrow("Environment with name 'nonexistent' not found");
    });
  });

  describe('test case generation', () => {
    it('should generate test cases with unique IDs', async () => {
      const result = await planRun(
        {
          specId: 'spec-123',
          envName: 'dev',
          selection: { mode: 'single', operationIds: ['getPets'] },
        },
        mockSpecRepo,
        mockEnvRepo,
        mockRunPlanRepo,
        mockTestTemplateRepo
      );

      const ids = result.tests.map((t) => t.id);
      const uniqueIds = new Set(ids);
      expect(ids.length).toBe(uniqueIds.size);
    });

    it('should include operation metadata in test cases', async () => {
      const result = await planRun(
        {
          specId: 'spec-123',
          envName: 'dev',
          selection: { mode: 'single', operationIds: ['getPets'] },
        },
        mockSpecRepo,
        mockEnvRepo,
        mockRunPlanRepo,
        mockTestTemplateRepo
      );

      expect(result.tests[0].operationId).toBe('getPets');
      expect(result.tests[0].expectedStatusCodes).toEqual([200]);
    });
  });
});
