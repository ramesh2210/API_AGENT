import InMemorySpecRepository from '../../../../src/infrastructure/persistence/InMemorySpecRepository';
import InMemoryEnvironmentRepository from '../../../../src/infrastructure/persistence/InMemoryEnvironmentRepository';
import InMemoryRunPlanRepository from '../../../../src/infrastructure/persistence/InMemoryRunPlanRepository';

import { NormalizedSpec } from '../../../../src/domain/models/NormalizedSpec';
import { EnvironmentConfig } from '../../../../src/domain/models/EnvironmentConfig';
import { RunPlan } from '../../../../src/domain/models/RunPlan';

describe('In-memory persistence repositories', () => {
  test('Spec repository save/get/list/delete', async () => {
    const repo = new InMemorySpecRepository();
    const spec: NormalizedSpec = {
      id: 'spec_1',
      title: 'Spec One',
      servers: ['https://api.test'],
      tags: [],
      operations: [],
      createdAt: new Date().toISOString(),
    };

    const saved = await repo.save(spec);
    expect(saved).toBeDefined();
    expect(saved.id).toBe('spec_1');
    const got = await repo.getById('spec_1');
    expect(got).not.toBeNull();
    const list = await repo.list();
    expect(list.length).toBeGreaterThanOrEqual(1);
    await repo.delete('spec_1');
    const deleted = await repo.getById('spec_1');
    expect(deleted).toBeNull();
  });

  test('Environment repository create/get/list/update/delete', async () => {
    const repo = new InMemoryEnvironmentRepository();
    const env: EnvironmentConfig = {
      id: 'env_1',
      specId: 'spec_1',
      name: 'qa',
      baseUrl: 'https://qa.api',
      createdAt: new Date().toISOString(),
    } as any;

    const created = await repo.create(env);
    expect(created).toBeDefined();
    expect(created.id).toBe('env_1');
    const got = await repo.getById('env_1');
    expect(got).not.toBeNull();
    const list = await repo.listBySpec('spec_1');
    expect(list.find(e => e.id === 'env_1')).toBeDefined();

    created.baseUrl = 'https://qa2.api';
    const updated = await repo.update(created);
    expect(updated.baseUrl).toBe('https://qa2.api');

    await repo.delete('env_1');
    const postDelete = await repo.getById('env_1');
    expect(postDelete).toBeNull();
  });

  test('RunPlan repository save/get/update/list', async () => {
    const repo = new InMemoryRunPlanRepository();
    const plan: RunPlan = {
      runId: 'run_1',
      specId: 'spec_1',
      envName: 'qa',
      tests: [],
      createdAt: new Date().toISOString(),
    } as any;

    const saved = await repo.save(plan);
    expect(saved.runId).toBe('run_1');
    const got = await repo.getById('run_1');
    expect(got).not.toBeNull();

    saved.status = 'running';
    const updated = await repo.update(saved);
    expect(updated.status).toBe('running');

    const list = await repo.listBySpec('spec_1');
    expect(list.find(p => p.runId === 'run_1')).toBeDefined();
  });
});
