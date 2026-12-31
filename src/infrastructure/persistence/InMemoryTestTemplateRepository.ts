import { TestCaseDefinition, PayloadStrategy, TestType } from '../../domain/models/TestCaseDefinition';
import TestTemplateRepository, { TemplateOptions } from '../../domain/repositories/TestTemplateRepository';
import { Operation } from '../../domain/models/Operation';

const DEFAULT_SUCCESS_CODES = [200, 201, 202, 204];

/** Success codes the spec declares for the operation (falls back to common 2xx). */
function successCodes(op?: Operation): number[] {
  const declared = (op?.responses || [])
    .map((r) => r.statusCode)
    .filter((c) => c >= 200 && c < 300);
  return declared.length > 0 ? Array.from(new Set(declared)) : DEFAULT_SUCCESS_CODES;
}

/** Client-error codes that mean "the server rejected bad input". */
function validationCodes(op?: Operation): number[] {
  const declared = (op?.responses || [])
    .map((r) => r.statusCode)
    .filter((c) => c >= 400 && c < 500 && c !== 401 && c !== 403 && c !== 404);
  return Array.from(new Set([400, 422, ...declared]));
}

function hasSecurity(op?: Operation): boolean {
  return !!op?.security && op.security.some((req) => req && Object.keys(req).length > 0);
}

/**
 * In-memory implementation of TestTemplateRepository.
 * Provides default test case templates for operations.
 */
export class InMemoryTestTemplateRepository implements TestTemplateRepository {
  async getTemplatesForOperation(
    operationId: string,
    specId = 'unknown',
    options: TemplateOptions = {}
  ): Promise<TestCaseDefinition[]> {
    const now = new Date().toISOString();
    const op = options.operation;

    // Without operation details keep the legacy behaviour (all three templates)
    const tailored = !!op;
    const includeNegative = tailored ? !!options.includeNegativeTests : options.includeNegativeTests !== false;
    const includeAuth = tailored ? !!options.includeAuthTests : options.includeAuthTests !== false;

    const templates: TestCaseDefinition[] = [
      {
        id: `${operationId}_happy`,
        specId,
        operationId,
        name: 'Happy Path',
        description: 'Test with valid inputs expecting success response',
        type: 'happy' as TestType,
        expectedStatusCodes: tailored ? successCodes(op) : [200, 201],
        payloadStrategy: 'example' as PayloadStrategy,
        createdAt: now,
      },
    ];

    // A "send an empty body" test only makes sense when the body has required fields
    const required = op?.requestBody?.schema?.required;
    const takesBody = !tailored || (Array.isArray(required) && required.length > 0);
    if (includeNegative && takesBody) {
      templates.push({
        id: `${operationId}_validation`,
        specId,
        operationId,
        name: 'Validation Error',
        description: 'Send an empty/invalid body expecting a 4xx client error',
        type: 'negative' as TestType,
        expectedStatusCodes: tailored ? validationCodes(op) : [400],
        payloadStrategy: 'template' as PayloadStrategy,
        payload: {},
        createdAt: now,
      });
    }

    // Removing credentials only fails on endpoints that actually require them
    if (includeAuth && (!tailored || hasSecurity(op))) {
      templates.push({
        id: `${operationId}_auth`,
        specId,
        operationId,
        name: 'Auth Error',
        description: 'Call without credentials expecting 401/403',
        type: 'auth' as TestType,
        expectedStatusCodes: [401, 403],
        payloadStrategy: 'example' as PayloadStrategy,
        createdAt: now,
      });
    }

    return templates;
  }
}

export default InMemoryTestTemplateRepository;
