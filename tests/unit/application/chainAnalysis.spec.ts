import { analyzeChain, autoFixChain, pickOperationsHeuristic, pickOperationsWithAi } from '../../../src/application/chain/chainAnalysis';
import { planChainHeuristic, ChainStep } from '../../../src/application/chain/apiChain.usecase';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';

const petSchema = {
  type: 'object',
  required: ['name'],
  properties: { id: { type: 'integer' }, name: { type: 'string' } },
};
const idParam = [{ name: 'petId', in: 'path' as const, required: true, schema: { type: 'integer' } }];

const spec: NormalizedSpec = {
  id: 'spec-1',
  title: 'Pets',
  servers: [],
  tags: [],
  createdAt: '',
  operations: [
    { operationId: 'addPet', method: 'POST', path: '/pet', tags: [], parameters: [], requestBody: { contentType: 'application/json', schema: petSchema }, responses: [{ statusCode: 200, schema: petSchema }] },
    { operationId: 'updatePet', method: 'PUT', path: '/pet', tags: [], parameters: [], requestBody: { contentType: 'application/json', schema: petSchema }, responses: [{ statusCode: 200, schema: petSchema }] },
    { operationId: 'getPetById', method: 'GET', path: '/pet/{petId}', tags: [], parameters: idParam, responses: [{ statusCode: 200, schema: petSchema }, { statusCode: 404 }] },
    { operationId: 'deletePet', method: 'DELETE', path: '/pet/{petId}', tags: [], parameters: idParam, responses: [{ statusCode: 200 }] },
    { operationId: 'uploadFile', method: 'POST', path: '/pet/{petId}/uploadImage', tags: [], parameters: idParam, requestBody: { contentType: 'multipart/form-data', schema: { type: 'object', properties: { file: { type: 'file' } } } }, responses: [{ statusCode: 200 }] },
    { operationId: 'getInventory', method: 'GET', path: '/store/inventory', tags: [], parameters: [], responses: [{ statusCode: 200 }], security: [{ api_key: [] }] },
  ],
};

describe('chain analysis', () => {
  it('explains why a manually picked chain without a create step will fail, and offers the fix', () => {
    const steps = planChainHeuristic(spec, ['getPetById', 'deletePet']).steps;
    const a = analyzeChain(spec, steps);
    const msg = a.issues.find((i) => i.operationId === 'getPetById');
    expect(msg?.message).toMatch(/404/);
    expect(msg?.fix).toMatchObject({ kind: 'addProducer', producerOperationId: 'addPet', param: 'petId' });
    expect(msg?.fixLabel).toBe('Add "POST /pet" first');
  });

  it('auto-fix adds the create step and links the id so the chain is ready', () => {
    const steps = planChainHeuristic(spec, ['getPetById', 'deletePet']).steps;
    const fixed = autoFixChain(spec, steps);
    expect(fixed.steps.map((s) => s.operationId)).toEqual(['addPet', 'getPetById', 'deletePet']);
    expect(fixed.steps[0].extract).toEqual([{ var: 'petId', from: 'response.body', path: 'id' }]);
    expect(fixed.steps[1].pathParams).toEqual({ petId: '{{petId}}' });
    expect(fixed.steps[2].pathParams).toEqual({ petId: '{{petId}}' });
    expect(fixed.analysis.ready).toBe(true);
    expect(fixed.analysis.warnings).toBe(0);
  });

  it('flags using a record after it was deleted', () => {
    const steps: ChainStep[] = [
      { id: 'a', operationId: 'addPet', body: { name: 'Rex' }, extract: [{ var: 'petId', from: 'response.body', path: 'id' }] },
      { id: 'b', operationId: 'deletePet', pathParams: { petId: '{{petId}}' } },
      { id: 'c', operationId: 'getPetById', pathParams: { petId: '{{petId}}' } },
    ];
    const a = analyzeChain(spec, steps);
    expect(a.ready).toBe(false);
    const issue = a.issues.find((i) => i.stepId === 'c' && i.severity === 'error');
    expect(issue?.message).toMatch(/already deleted/);
    const fixed = autoFixChain(spec, steps);
    expect(fixed.steps.map((s) => s.id)).toEqual(['a', 'c', 'b']);
    expect(fixed.analysis.ready).toBe(true);
  });

  it('flags variables used before they are saved, and missing required body fields', () => {
    const steps: ChainStep[] = [
      { id: 'g', operationId: 'getPetById', pathParams: { petId: '{{petId}}' } },
      { id: 'a', operationId: 'addPet', body: { id: 1 }, extract: [{ var: 'petId', from: 'response.body', path: 'id' }] },
    ];
    const a = analyzeChain(spec, steps);
    expect(a.issues.some((i) => i.stepId === 'g' && /before step 2 saves it/.test(i.message))).toBe(true);
    expect(a.issues.some((i) => i.stepId === 'a' && /missing required field\(s\): name/.test(i.message))).toBe(true);
  });

  it('warns about update-by-body using a fixed id instead of the created one', () => {
    const steps: ChainStep[] = [
      { id: 'a', operationId: 'addPet', body: { name: 'Rex' }, extract: [{ var: 'petId', from: 'response.body', path: 'id' }] },
      { id: 'u', operationId: 'updatePet', body: { id: 1, name: 'Rex' } },
    ];
    const a = analyzeChain(spec, steps);
    expect(a.issues.find((i) => i.stepId === 'u')?.fix).toEqual({ kind: 'linkBody', stepId: 'u', field: 'id', var: 'petId' });
  });

  it('warns about auth-protected endpoints when the environment has no credentials', () => {
    const steps = planChainHeuristic(spec, ['getInventory']).steps;
    const a = analyzeChain(spec, steps, { id: 'e', specId: 'spec-1', name: 'qa', baseUrl: 'http://x', createdAt: '', authConfig: { type: 'none' } });
    expect(a.issues.some((i) => /needs authentication/.test(i.message))).toBe(true);
  });

  describe('automatic endpoint picking', () => {
    it('picks a full create → read → update → delete lifecycle and skips file uploads', () => {
      const pick = pickOperationsHeuristic(spec);
      expect(pick.operationIds).toEqual(['addPet', 'getPetById', 'updatePet', 'deletePet']);
      expect(pick.operationIds).not.toContain('uploadFile');
    });

    it('drops unknown ids from the AI pick and falls back when AI fails', async () => {
      const ok = await pickOperationsWithAi(spec, {
        isLlmAvailable: () => true,
        generateJson: jest.fn().mockResolvedValue({ operationIds: ['addPet', 'nope', 'getPetById'], reason: 'r' }),
      });
      expect(ok).toMatchObject({ operationIds: ['addPet', 'getPetById'], source: 'ai' });

      const failed = await pickOperationsWithAi(spec, {
        isLlmAvailable: () => true,
        generateJson: jest.fn().mockRejectedValue(new Error('timeout')),
      });
      expect(failed.source).toBe('heuristic');
      expect(failed.operationIds.length).toBeGreaterThan(0);
    });
  });
});
