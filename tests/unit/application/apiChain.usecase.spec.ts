import {
  planChainHeuristic,
  planChainWithAi,
  resolveTemplates,
  readPath,
} from '../../../src/application/chain/apiChain.usecase';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';

const petSchema = {
  type: 'object',
  required: ['name'],
  properties: { id: { type: 'integer' }, name: { type: 'string' }, status: { type: 'string' } },
};

const spec: NormalizedSpec = {
  id: 'spec-1',
  title: 'Pets',
  servers: ['http://api.test/v2'],
  tags: [],
  createdAt: new Date().toISOString(),
  operations: [
    {
      operationId: 'deletePet',
      method: 'DELETE',
      path: '/pet/{petId}',
      tags: [],
      parameters: [{ name: 'petId', in: 'path', required: true, schema: { type: 'integer' } }],
      responses: [{ statusCode: 200 }],
    },
    {
      operationId: 'getPetById',
      method: 'GET',
      path: '/pet/{petId}',
      tags: [],
      parameters: [{ name: 'petId', in: 'path', required: true, schema: { type: 'integer' } }],
      responses: [{ statusCode: 200, schema: petSchema }],
    },
    {
      operationId: 'addPet',
      method: 'POST',
      path: '/pet',
      tags: [],
      parameters: [],
      requestBody: { contentType: 'application/json', schema: petSchema },
      responses: [{ statusCode: 200, schema: petSchema }],
    },
    {
      operationId: 'updatePet',
      method: 'PUT',
      path: '/pet',
      tags: [],
      parameters: [],
      requestBody: { contentType: 'application/json', schema: petSchema },
      responses: [{ statusCode: 200, schema: petSchema }],
    },
  ],
};

describe('API chaining', () => {
  describe('planChainHeuristic (no AI)', () => {
    const plan = planChainHeuristic(spec, ['deletePet', 'getPetById', 'addPet', 'updatePet']);

    it('orders steps create → read → update → delete', () => {
      expect(plan.steps.map((s) => s.operationId)).toEqual(['addPet', 'getPetById', 'updatePet', 'deletePet']);
      expect(plan.source).toBe('heuristic');
    });

    it('saves the created id and links later steps to it', () => {
      expect(plan.steps[0].extract).toEqual([{ var: 'petId', from: 'response.body', path: 'id' }]);
      expect(plan.steps[1].pathParams).toEqual({ petId: '{{petId}}' });
      expect(plan.steps[2].body.id).toBe('{{petId}}');
      expect(plan.steps[3].pathParams).toEqual({ petId: '{{petId}}' });
    });

    it('uses spec success codes as expectations', () => {
      expect(plan.steps[0].expectStatus).toEqual([200]);
    });
  });

  describe('planChainWithAi', () => {
    it('falls back to the heuristic plan when AI is not configured', async () => {
      const llm = { isLlmAvailable: () => false, generateJson: jest.fn() };
      const plan = await planChainWithAi(spec, ['addPet', 'getPetById'], llm);
      expect(plan.source).toBe('heuristic');
      expect(llm.generateJson).not.toHaveBeenCalled();
    });

    it('validates the AI plan: drops unknown operations and flags undefined variables', async () => {
      const llm = {
        isLlmAvailable: () => true,
        generateJson: jest.fn().mockResolvedValue({
          steps: [
            { operationId: 'getPetById', pathParams: { petId: '{{petId}}' } },
            { operationId: 'madeUpOp' },
            { operationId: 'addPet', body: { name: 'Rex' }, extract: [{ var: 'petId', from: 'response.body', path: 'id' }] },
          ],
        }),
      };
      const plan = await planChainWithAi(spec, ['addPet', 'getPetById'], llm);
      expect(plan.source).toBe('ai');
      expect(plan.steps.map((s) => s.operationId)).toEqual(['getPetById', 'addPet']);
      expect(plan.warnings.some((w) => w.includes('madeUpOp'))).toBe(true);
      expect(plan.warnings.some((w) => w.includes('{{petId}} before'))).toBe(true);
    });

    it('falls back when the AI call throws', async () => {
      const llm = { isLlmAvailable: () => true, generateJson: jest.fn().mockRejectedValue(new Error('rate limited')) };
      const plan = await planChainWithAi(spec, ['addPet'], llm);
      expect(plan.source).toBe('heuristic');
      expect(plan.warnings[0]).toContain('rate limited');
    });
  });

  describe('resolveTemplates', () => {
    it('keeps the raw type for whole-value references and stringifies embedded ones', () => {
      const missing = new Set<string>();
      const out = resolveTemplates(
        { id: '{{petId}}', label: 'pet-{{petId}}', nested: ['{{name}}'] },
        { petId: 42, name: 'Rex' },
        missing
      );
      expect(out).toEqual({ id: 42, label: 'pet-42', nested: ['Rex'] });
      expect(missing.size).toBe(0);
    });

    it('reports unknown variables', () => {
      const missing = new Set<string>();
      resolveTemplates({ id: '{{nope}}' }, {}, missing);
      expect(Array.from(missing)).toEqual(['nope']);
    });
  });

  describe('readPath', () => {
    it('reads dot paths with array indexes and $ prefix', () => {
      const obj = { data: { items: [{ id: 7 }] } };
      expect(readPath(obj, 'data.items[0].id')).toBe(7);
      expect(readPath(obj, '$.data.items[0].id')).toBe(7);
      expect(readPath(obj, 'missing.path')).toBeUndefined();
    });
  });
});
