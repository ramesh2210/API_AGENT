/**
 * Unit tests for BuildPayloadFromSchema use case.
 * Phase 9 - LLM-Assisted Payload Builder
 */

import { BuildPayloadFromSchemaUseCase } from '../../../src/application/llm/buildPayloadFromSchema.usecase';
import { SpecRepository } from '../../../src/domain/repositories/SpecRepository';
import { PayloadBuilderLlmClient } from '../../../src/infrastructure/llm/PayloadBuilderLlmClient';
import { NormalizedSpec } from '../../../src/domain/models/NormalizedSpec';
import { Operation } from '../../../src/domain/models/Operation';
import { NotFoundError } from '../../../src/core/errors/NotFoundError';

describe('BuildPayloadFromSchemaUseCase', () => {
  let useCase: BuildPayloadFromSchemaUseCase;
  let mockSpecRepository: jest.Mocked<SpecRepository>;
  let mockLlmClient: jest.Mocked<PayloadBuilderLlmClient>;

  const mockSpec: NormalizedSpec = {
    id: 'spec-123',
    title: 'Test API',
    version: '1.0.0',
    servers: ['https://api.example.com'],
    tags: ['Customers', 'Orders', 'Payments'],
    createdAt: new Date().toISOString(),
    operations: [
      {
        operationId: 'POST_/customers',
        method: 'POST',
        path: '/customers',
        summary: 'Create customer',
        tags: ['Customers'],
        parameters: [],
        requestBody: {
          contentType: 'application/json',
          schema: {
            type: 'object',
            required: ['name', 'email'],
            properties: {
              name: { type: 'string', example: 'John Doe' },
              email: { type: 'string', example: 'john@example.com' },
              age: { type: 'number' },
            },
          },
        },
        responses: [{ statusCode: 201, description: 'Created' }],
      },
      {
        operationId: 'GET_/customers',
        method: 'GET',
        path: '/customers',
        summary: 'List customers',
        tags: ['Customers'],
        parameters: [],
        requestBody: null,
        responses: [{ statusCode: 200, description: 'OK' }],
      },
      {
        operationId: 'POST_/orders',
        method: 'POST',
        path: '/orders',
        summary: 'Create order',
        tags: ['Orders'],
        parameters: [],
        requestBody: {
          contentType: 'application/json',
          example: { productId: 'prod-123', quantity: 2 },
        },
        responses: [{ statusCode: 201, description: 'Created' }],
      },
      {
        operationId: 'POST_/payments',
        method: 'POST',
        path: '/payments',
        summary: 'Create payment',
        tags: ['Payments'],
        parameters: [],
        requestBody: {
          contentType: 'application/json',
          schema: {
            type: 'object',
            required: ['amount', 'currency', 'customerId'],
            properties: {
              amount: { type: 'number' },
              currency: { type: 'string' },
              customerId: { type: 'string' },
            },
          },
        },
        responses: [{ statusCode: 201, description: 'Created' }],
      },
    ],
  };

  beforeEach(() => {
    mockSpecRepository = {
      getById: jest.fn(),
      save: jest.fn(),
      list: jest.fn(),
      delete: jest.fn(),
    } as jest.Mocked<SpecRepository>;

    mockLlmClient = {
      buildFromSchema: jest.fn(),
    } as any;

    useCase = new BuildPayloadFromSchemaUseCase(mockSpecRepository, mockLlmClient);

    mockSpecRepository.getById.mockResolvedValue(mockSpec);
  });

  describe('Schema-only mode', () => {
    it('should build payload from schema examples in schema-only mode', async () => {
      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/customers',
        mode: 'schema-only',
      });

      expect(result.payload).toEqual({
        name: 'John Doe',
        email: 'john@example.com',
        age: 1.5,
      });
      expect(result.source.type).toBe('schema-placeholder');
      expect(result.metadata.llmUsed).toBe(false);
      expect(result.metadata.operationId).toBe('POST_/customers');
      expect(result.metadata.method).toBe('POST');
      expect(result.metadata.path).toBe('/customers');
      expect(mockLlmClient.buildFromSchema).not.toHaveBeenCalled();
    });

    it('should use explicit requestBody example when available', async () => {
      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/orders',
        mode: 'schema-only',
      });

      expect(result.payload).toEqual({
        productId: 'prod-123',
        quantity: 2,
      });
      expect(result.source.type).toBe('schema-example');
      expect(result.source.details).toBe('RequestBody.example');
      expect(result.metadata.llmUsed).toBe(false);
      expect(mockLlmClient.buildFromSchema).not.toHaveBeenCalled();
    });

    it('should return null payload for operations with no request body', async () => {
      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'GET_/customers',
        mode: 'schema-only',
      });

      expect(result.payload).toBeNull();
      expect(result.source.type).toBe('schema-placeholder');
      expect(result.source.details).toBe('No request body schema');
      expect(result.metadata.llmUsed).toBe(false);
      expect(mockLlmClient.buildFromSchema).not.toHaveBeenCalled();
    });
  });

  describe('Schema-with-LLM mode', () => {
    it('should ask LLM only for fields without examples (optional ones included)', async () => {
      mockLlmClient.buildFromSchema.mockResolvedValue({ name: 'ignored', age: 34 });

      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/customers',
        mode: 'schema-with-llm',
        hints: { locale: 'IN', domain: 'banking' },
      });

      // Fields with examples keep them; only `age` (no example) comes from the LLM
      expect(result.payload).toEqual({
        name: 'John Doe',
        email: 'john@example.com',
        age: 34,
      });
      expect(result.metadata.llmUsed).toBe(true);
      expect(result.metadata.missingFields?.map((f) => f.field)).toEqual(['age']);
      expect(mockLlmClient.buildFromSchema).toHaveBeenCalledTimes(1);
    });

    it('should call LLM when required fields have no examples', async () => {
      mockLlmClient.buildFromSchema.mockResolvedValue({
        amount: 100.5,
        currency: 'INR',
        customerId: 'cust-456',
      });

      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/payments',
        mode: 'schema-with-llm',
        hints: { locale: 'IN', domain: 'banking' },
      });

      expect(mockLlmClient.buildFromSchema).toHaveBeenCalledTimes(1);
      expect(mockLlmClient.buildFromSchema).toHaveBeenCalledWith(
        expect.objectContaining({
          schema: expect.any(Object),
          hints: expect.objectContaining({
            locale: 'IN',
            domain: 'banking',
            operation: expect.objectContaining({
              method: 'POST',
              path: '/payments',
              summary: 'Create payment',
            }),
            missingFields: ['amount', 'currency', 'customerId'],
          }),
        })
      );

      expect(result.payload).toEqual({
        amount: 100.5,
        currency: 'INR',
        customerId: 'cust-456',
      });
      expect(result.source.type).toBe('llm-assisted');
      expect(result.metadata.llmUsed).toBe(true);
      expect(result.metadata.missingFields).toHaveLength(3);
      expect(result.metadata.missingFields?.map(f => f.field)).toEqual([
        'amount',
        'currency',
        'customerId',
      ]);
    });

    it('should merge LLM payload with schema payload for missing fields', async () => {
      // Modify spec to have partial examples
      const specWithPartialExamples = {
        ...mockSpec,
        operations: [
          ...mockSpec.operations.slice(0, 3),
          {
            ...mockSpec.operations[3],
            requestBody: {
              contentType: 'application/json',
              schema: {
                type: 'object',
                required: ['amount', 'currency', 'customerId'],
                properties: {
                  amount: { type: 'number', example: 100 },
                  currency: { type: 'string' },
                  customerId: { type: 'string' },
                },
              },
            },
          },
        ],
      };

      mockSpecRepository.getById.mockResolvedValue(specWithPartialExamples);
      mockLlmClient.buildFromSchema.mockResolvedValue({
        amount: 100,
        currency: 'USD',
        customerId: 'cust-llm-789',
      });

      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/payments',
        mode: 'schema-with-llm',
      });

      // amount has example, so it should come from schema
      // currency and customerId should come from LLM
      expect(result.payload).toEqual({
        amount: 100, // from schema example
        currency: 'USD', // from LLM
        customerId: 'cust-llm-789', // from LLM
      });
      expect(result.metadata.llmUsed).toBe(true);
      expect(result.metadata.missingFields?.map(f => f.field)).toEqual([
        'currency',
        'customerId',
      ]);
    });

    it('should fall back to schema payload when LLM call fails', async () => {
      mockLlmClient.buildFromSchema.mockRejectedValue(new Error('LLM service unavailable'));

      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/payments',
        mode: 'schema-with-llm',
        hints: { locale: 'IN' },
      });

      expect(mockLlmClient.buildFromSchema).toHaveBeenCalledTimes(1);
      expect(result.payload).toEqual({
        amount: 1.5,
        currency: 'sample_currency',
        customerId: 'sample_customerId',
      });
      expect(result.source.type).toBe('schema-placeholder');
      expect(result.source.details).toBe('LLM failed, using schema placeholders');
      expect(result.metadata.llmUsed).toBe(false);
      expect(result.metadata.missingFields).toHaveLength(3);
    });
  });

  describe('Error handling', () => {
    it('should throw NotFoundError when spec does not exist', async () => {
      mockSpecRepository.getById.mockResolvedValue(null);

      await expect(
        useCase.execute({
          specId: 'nonexistent-spec',
          operationId: 'POST_/customers',
          mode: 'schema-only',
        })
      ).rejects.toThrow(NotFoundError);
      await expect(
        useCase.execute({
          specId: 'nonexistent-spec',
          operationId: 'POST_/customers',
          mode: 'schema-only',
        })
      ).rejects.toThrow('Spec not found: nonexistent-spec');
    });

    it('should throw NotFoundError when operation does not exist', async () => {
      await expect(
        useCase.execute({
          specId: 'spec-123',
          operationId: 'POST_/nonexistent',
          mode: 'schema-only',
        })
      ).rejects.toThrow(NotFoundError);
      await expect(
        useCase.execute({
          specId: 'spec-123',
          operationId: 'POST_/nonexistent',
          mode: 'schema-only',
        })
      ).rejects.toThrow('Operation not found: POST_/nonexistent');
    });
  });

  describe('Metadata', () => {
    it('should include correct metadata in response', async () => {
      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/customers',
        mode: 'schema-only',
      });

      expect(result.metadata).toMatchObject({
        operationId: 'POST_/customers',
        method: 'POST',
        path: '/customers',
        contentType: 'application/json',
        llmUsed: false,
      });
    });

    it('should include missing fields in metadata when using LLM', async () => {
      mockLlmClient.buildFromSchema.mockResolvedValue({
        amount: 100,
        currency: 'USD',
        customerId: 'cust-123',
      });

      const result = await useCase.execute({
        specId: 'spec-123',
        operationId: 'POST_/payments',
        mode: 'schema-with-llm',
      });

      expect(result.metadata.missingFields).toHaveLength(3);
      expect(result.metadata.missingFields?.[0]).toMatchObject({
        field: 'amount',
        path: 'amount',
        schema: expect.objectContaining({ type: 'number' }),
      });
    });
  });
});
