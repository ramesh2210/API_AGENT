import { createEnvironment } from '../../../src/application/environment/createEnvironment.usecase';
import { listEnvironments } from '../../../src/application/environment/listEnvironments.usecase';
import { updateEnvironment } from '../../../src/application/environment/updateEnvironment.usecase';
import { deleteEnvironment } from '../../../src/application/environment/deleteEnvironment.usecase';
import { InMemoryEnvironmentRepository } from '../../../src/infrastructure/persistence/InMemoryEnvironmentRepository';
import { InMemorySpecRepository } from '../../../src/infrastructure/persistence/InMemorySpecRepository';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';

describe('Environment Use Cases', () => {
  let envRepo: InMemoryEnvironmentRepository;
  let specRepo: InMemorySpecRepository;
  let testSpecId: string;

  beforeEach(async () => {
    envRepo = new InMemoryEnvironmentRepository();
    specRepo = new InMemorySpecRepository();

    // Create a test spec
    const testSpec: NormalizedSpec = {
      id: 'spec_test_001',
      title: 'Test API',
      version: '1.0.0',
      servers: ['https://api.test.com'],
      operations: [],
      tags: [],
      createdAt: new Date().toISOString()
    };
    await specRepo.save(testSpec);
    testSpecId = testSpec.id;
  });

  describe('createEnvironment', () => {
    it('should create a new environment successfully', async () => {
      const input = {
        specId: testSpecId,
        name: 'dev',
        baseUrl: 'https://dev.api.test.com',
        defaultHeaders: { 'x-api-key': 'test-key' },
        authConfig: { type: 'bearer' as const, credentials: { token: 'test-token' } },
        description: 'Development environment'
      };

      const result = await createEnvironment(input, envRepo, specRepo);

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.specId).toBe(testSpecId);
      expect(result.name).toBe('dev');
      expect(result.baseUrl).toBe('https://dev.api.test.com');
      expect(result.description).toBe('Development environment');
      expect(result.deleted).toBe(false);
    });

    it('should throw error if spec does not exist', async () => {
      const input = {
        specId: 'non-existent-spec',
        name: 'dev',
        baseUrl: 'https://dev.api.test.com'
      };

      await expect(createEnvironment(input, envRepo, specRepo)).rejects.toThrow('not found');
    });

    it('should throw error if environment name already exists for spec', async () => {
      const input = {
        specId: testSpecId,
        name: 'qa',
        baseUrl: 'https://qa.api.test.com'
      };

      await createEnvironment(input, envRepo, specRepo);

      // Try to create another environment with the same name
      await expect(createEnvironment(input, envRepo, specRepo)).rejects.toThrow('already exists');
    });
  });

  describe('listEnvironments', () => {
    it('should list all environments for a spec', async () => {
      // Create multiple environments
      await createEnvironment(
        { specId: testSpecId, name: 'dev', baseUrl: 'https://dev.api.test.com' },
        envRepo,
        specRepo
      );
      await createEnvironment(
        { specId: testSpecId, name: 'qa', baseUrl: 'https://qa.api.test.com' },
        envRepo,
        specRepo
      );

      const result = await listEnvironments(testSpecId, envRepo);

      expect(result).toHaveLength(2);
      expect(result.map(e => e.name).sort()).toEqual(['dev', 'qa']);
    });

    it('should return empty array for spec with no environments', async () => {
      const result = await listEnvironments(testSpecId, envRepo);

      expect(result).toEqual([]);
    });
  });

  describe('updateEnvironment', () => {
    it('should update environment successfully', async () => {
      const created = await createEnvironment(
        { specId: testSpecId, name: 'dev', baseUrl: 'https://dev.api.test.com' },
        envRepo,
        specRepo
      );

      const updated = await updateEnvironment(
        created.id,
        { baseUrl: 'https://dev2.api.test.com', description: 'Updated dev environment' },
        envRepo
      );

      expect(updated.baseUrl).toBe('https://dev2.api.test.com');
      expect(updated.description).toBe('Updated dev environment');
      expect(updated.name).toBe('dev'); // Name should remain unchanged
    });

    it('should throw error if environment does not exist', async () => {
      await expect(
        updateEnvironment('non-existent-env', { baseUrl: 'https://new.api.test.com' }, envRepo)
      ).rejects.toThrow('not found');
    });

    it('should throw error if new name already exists', async () => {
      const env1 = await createEnvironment(
        { specId: testSpecId, name: 'dev', baseUrl: 'https://dev.api.test.com' },
        envRepo,
        specRepo
      );
      await createEnvironment(
        { specId: testSpecId, name: 'qa', baseUrl: 'https://qa.api.test.com' },
        envRepo,
        specRepo
      );

      await expect(updateEnvironment(env1.id, { name: 'qa' }, envRepo)).rejects.toThrow('already exists');
    });
  });

  describe('deleteEnvironment', () => {
    it('should delete environment successfully', async () => {
      const created = await createEnvironment(
        { specId: testSpecId, name: 'dev', baseUrl: 'https://dev.api.test.com' },
        envRepo,
        specRepo
      );

      await deleteEnvironment(created.id, envRepo);

      const retrieved = await envRepo.getById(created.id);
      expect(retrieved).toBeNull();
    });

    it('should throw error if environment does not exist', async () => {
      await expect(deleteEnvironment('non-existent-env', envRepo)).rejects.toThrow('not found');
    });
  });
});
