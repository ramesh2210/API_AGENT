import OpenApiNormalizer from '../../../../src/infrastructure/swagger/OpenApiNormalizer';

describe('OpenApiNormalizer', () => {
  test('normalizes a simple OAS3 document', () => {
    const doc = {
      openapi: '3.0.0',
      info: { title: 'Test API', version: 'v1' },
      servers: [{ url: 'https://api.test' }],
      paths: {
        '/pets': {
          get: {
            operationId: 'getPets',
            summary: 'List pets',
            responses: {
              '200': {
                description: 'OK',
                content: {
                  'application/json': {
                    schema: { type: 'array', items: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
      },
    };

    const normalized = OpenApiNormalizer.normalize(doc, { source: 'test' });
    expect(normalized).toBeDefined();
    expect(normalized.title).toBe('Test API');
    expect(normalized.version).toBe('v1');
    expect(Array.isArray(normalized.servers)).toBe(true);
    expect(normalized.servers[0]).toBe('https://api.test');
    expect(Array.isArray(normalized.operations)).toBe(true);
    expect(normalized.operations.length).toBe(1);
    const op = normalized.operations[0];
    expect(op.operationId).toBe('getPets');
    expect(op.method).toBe('GET');
    expect(op.path).toBe('/pets');
    expect(op.responses.some(r => r.statusCode === 200)).toBe(true);
  });

  test('throws when parsedSpec is invalid', () => {
    // @ts-ignore
    expect(() => OpenApiNormalizer.normalize(null)).toThrow();
  });
});
