jest.mock('../../../src/infrastructure/http/AxiosExecutionAdapter', () => ({
  executeOperation: jest.fn(),
}));

import { runChain } from '../../../src/application/chain/apiChain.usecase';
import { executeOperation } from '../../../src/infrastructure/http/AxiosExecutionAdapter';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';

const mockExec = executeOperation as jest.Mock;

const spec: NormalizedSpec = {
  id: 's',
  title: 'Pets',
  servers: [],
  tags: [],
  createdAt: '',
  operations: [
    { operationId: 'addPet', method: 'POST', path: '/pet', tags: [], parameters: [], requestBody: { contentType: 'application/json', schema: { type: 'object' } }, responses: [{ statusCode: 200 }] },
    { operationId: 'getPetById', method: 'GET', path: '/pet/{petId}', tags: [], parameters: [{ name: 'petId', in: 'path', required: true }], responses: [{ statusCode: 200 }] },
  ],
};
const env = { id: 'e', specId: 's', name: 'local', baseUrl: 'http://x', createdAt: '' };

const ok = (status: number, body: any, url: string, method: string) => ({
  status,
  statusText: 'OK',
  headers: {},
  body,
  durationMs: 5,
  request: { url, method },
});

describe('runChain explains each step', () => {
  beforeEach(() => mockExec.mockReset());

  it('records which earlier step each variable came from, and the checks that decided pass/fail', async () => {
    mockExec
      .mockResolvedValueOnce(ok(200, { id: 42, name: 'Rex' }, 'http://x/pet', 'POST'))
      .mockResolvedValueOnce(ok(200, { id: 42, name: 'Rex' }, 'http://x/pet/42', 'GET'));

    const res = await runChain(spec, env, [
      { id: 'a', operationId: 'addPet', name: 'Create', body: { name: 'Rex' }, extract: [{ var: 'petId', from: 'response.body', path: 'id' }] },
      { id: 'b', operationId: 'getPetById', name: 'Read', pathParams: { petId: '{{petId}}' } },
    ]);

    const [first, second] = res.results;
    expect(first.checks).toEqual([
      expect.objectContaining({ passed: true, actual: 200, label: expect.stringContaining('Response status 200') }),
      expect.objectContaining({ passed: true, actual: 42, label: 'Saved {{petId}} from response.body.id' }),
    ]);
    expect(first.usedVariables).toEqual([]);

    expect(second.usedVariables).toEqual([
      {
        name: 'petId',
        value: 42,
        fromStepIndex: 0,
        fromStepName: 'Create',
        fromOperationId: 'addPet',
        source: 'response.body',
        path: 'id',
        usedIn: ['pathParams.petId'],
      },
    ]);
    expect(second.template).toEqual(expect.objectContaining({ pathParams: { petId: '{{petId}}' } }));
    expect(mockExec.mock.calls[1][2].pathParams).toEqual({ petId: 42 });
  });

  it('explains a failed status check', async () => {
    mockExec.mockResolvedValueOnce(ok(404, { message: 'not found' }, 'http://x/pet/1', 'GET'));
    const res = await runChain(spec, env, [{ id: 'b', operationId: 'getPetById', pathParams: { petId: 1 } }]);
    expect(res.results[0].status).toBe('failed');
    expect(res.results[0].checks?.[0]).toMatchObject({ passed: false, expected: [200], actual: 404 });
  });
});
