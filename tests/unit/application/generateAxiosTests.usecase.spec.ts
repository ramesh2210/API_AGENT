import { generateAxiosTests } from '../../../src/application/testgen/generateAxiosTests.usecase';
import { InMemorySpecRepository } from '../../../src/infrastructure/persistence/InMemorySpecRepository';
import { InMemoryTestTemplateRepository } from '../../../src/infrastructure/persistence/InMemoryTestTemplateRepository';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';
import { Operation } from '../../../src/domain/models/Operation';
import { TestCaseDefinition } from '../../../src/domain/models/TestCaseDefinition';

describe('Generate Axios Tests Use Case - Phase 8', () => {
  let specRepo: InMemorySpecRepository;
  let testTemplateRepo: InMemoryTestTemplateRepository;
  let testSpecId: string;

  beforeEach(async () => {
    specRepo = new InMemorySpecRepository();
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
        parameters: [
          {
            name: 'id',
            in: 'query',
            required: false,
            description: 'Filter by ID',
          },
        ],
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
      id: 'spec_testgen_001',
      title: 'Test API',
      version: '1.0.0',
      servers: ['https://api.test.com'],
      operations: testOperations,
      tags: ['users', 'orders'],
      createdAt: new Date().toISOString(),
    };
    await specRepo.save(testSpec);
    testSpecId = testSpec.id;
  });

  describe('generateAxiosTests', () => {
    it('should generate test code for full selection', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'full' },
        },
        specRepo,
        testTemplateRepo
      );

      expect(result).toBeDefined();
      expect(result.code).toBeDefined();
      expect(result.code.length).toBeGreaterThan(0);
      expect(result.code).toContain('describe');
      expect(result.code).toContain('it(');
      expect(result.code).toContain('axios');
      expect(result.metadata.testCount).toBeGreaterThan(0);
      expect(result.metadata.operationCount).toBe(3);
      expect(result.testCases.length).toBeGreaterThan(0);
    });

    it('should generate test code for tag selection', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'tag', tags: ['users'] },
        },
        specRepo,
        testTemplateRepo
      );

      expect(result.metadata.operationCount).toBe(2); // 2 user operations
      expect(result.code).toContain('GET /users');
      expect(result.code).toContain('POST /users');
      expect(result.code).not.toContain('GET /orders');
    });

    it('should generate test code for single operation selection', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'single', operationIds: ['GET_/users'] },
        },
        specRepo,
        testTemplateRepo
      );

      expect(result.metadata.operationCount).toBe(1);
      expect(result.code).toContain('GET /users');
      expect(result.code).not.toContain('POST /users');
    });

    it('should include proper Jest+Axios structure', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'full' },
        },
        specRepo,
        testTemplateRepo
      );

      expect(result.code).toContain(`describe('Test API - API Tests'`);
      expect(result.code).toContain('const baseUrl');
      expect(result.code).toContain('method:');
      expect(result.code).toContain('url:');
      expect(result.code).toContain('expect(');
      expect(result.code).toContain('toContain');
    });

    it('should include path parameters as TODO comments', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'single', operationIds: ['POST_/users'] },
        },
        specRepo,
        testTemplateRepo
      );

      // Should mention the query parameter in comments
      expect(result.code).toContain('TODO');
    });

    it('should group operations by tag by default', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'full' },
        },
        specRepo,
        testTemplateRepo
      );

      // Should have describe blocks for tags
      expect(result.code).toContain(`describe('users'`);
      expect(result.code).toContain(`describe('orders'`);
    });

    it('should include generated timestamp and spec info', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'full' },
        },
        specRepo,
        testTemplateRepo
      );

      expect(result.code).toContain('Auto-generated test suite');
      expect(result.code).toContain('Test API');
      expect(result.code).toContain('1.0.0');
    });

    it('should throw error if spec not found', async () => {
      await expect(
        generateAxiosTests(
          {
            specId: 'non-existent-spec',
            selection: { mode: 'full' },
          },
          specRepo,
          testTemplateRepo
        )
      ).rejects.toThrow('not found');
    });

    it('should throw error if no operations match selection', async () => {
      await expect(
        generateAxiosTests(
          {
            specId: testSpecId,
            selection: { mode: 'tag', tags: ['non-existent-tag'] },
          },
          specRepo,
          testTemplateRepo
        )
      ).rejects.toThrow('No operations matched');
    });

    it('should return correct metadata', async () => {
      const result = await generateAxiosTests(
        {
          specId: testSpecId,
          selection: { mode: 'full' },
        },
        specRepo,
        testTemplateRepo
      );

      expect(result.metadata).toBeDefined();
      expect(result.metadata.fileName).toBe(`${testSpecId}-tests.spec.ts`);
      expect(result.metadata.testCount).toBeGreaterThan(0);
      expect(result.metadata.operationCount).toBe(3);
      expect(result.metadata.describeBlocks).toBe(3);
    });
  });
});
