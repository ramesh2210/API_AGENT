import SwaggerParserAdapter from '../../../../src/infrastructure/swagger/SwaggerParserAdapter';

describe('SwaggerParserAdapter', () => {
  test('parses JSON content', async () => {
    const json = JSON.stringify({ info: { title: 'JSON API', version: '1.0.0' } });
    const parsed = await SwaggerParserAdapter.parse(json as any);
    expect(parsed).toBeDefined();
    expect(parsed.info).toBeDefined();
    expect(parsed.info.title).toBe('JSON API');
  });

  test('parses YAML content', async () => {
    const yaml = `openapi: 3.0.0
info:
  title: YAML API
  version: "1.0.0"
`;
    const parsed = await SwaggerParserAdapter.parse(yaml);
    expect(parsed).toBeDefined();
    expect(parsed.openapi).toBe('3.0.0');
    expect(parsed.info.title).toBe('YAML API');
  });

  test('throws on invalid content', async () => {
    await expect(SwaggerParserAdapter.parse(123 as any)).rejects.toThrow();
    await expect(SwaggerParserAdapter.parse('not: : valid: : yaml')).rejects.toThrow();
  });
});
