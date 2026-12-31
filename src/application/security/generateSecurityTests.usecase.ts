/**
 * Generate Security Tests Use Case.
 * Creates security test cases from a NormalizedSpec.
 * 
 * Application layer - orchestrates security test generation.
 */
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation } from '../../domain/models/Operation';
import {
    SecurityTestCase,
    SecurityTestStrategy,
    SecurityTestType,
    SecuritySeverity,
    SecurityPayload,
    SecurityStrategies,
} from '../../domain/models/SecurityTest';
import { getPayloadsByType, corsTestScenarios } from '../../infrastructure/security/SecurityPayloads';
import { generateId } from '../../utils/idGenerator';

/**
 * Input for security test generation.
 */
export interface GenerateSecurityTestsInput {
    spec: NormalizedSpec;
    strategy?: 'basic' | 'standard' | 'exhaustive';
    operationIds?: string[];  // Optional: filter to specific operations
    customStrategy?: Partial<SecurityTestStrategy>;  // Optional: custom config
}

/**
 * Output of security test generation.
 */
export interface GenerateSecurityTestsOutput {
    specId: string;
    specTitle: string;
    strategy: string;
    testCases: SecurityTestCase[];
    summary: {
        totalTests: number;
        byType: Record<SecurityTestType, number>;
        bySeverity: Record<SecuritySeverity, number>;
        operationsCovered: number;
    };
}

/**
 * Map test types to severity.
 */
function getSeverity(type: SecurityTestType): SecuritySeverity {
    switch (type) {
        case 'sql_injection':
        case 'auth_bypass':
        case 'broken_auth':
            return 'critical';
        case 'xss':
        case 'path_traversal':
        case 'header_injection':
            return 'high';
        case 'sensitive_data':
        case 'cors':
            return 'medium';
        case 'rate_limit':
        case 'method_tampering':
            return 'low';
        default:
            return 'info';
    }
}

/**
 * Get target fields from operation parameters and request body.
 */
function getTargetFields(operation: Operation): { field: string; location: 'query' | 'path' | 'header' | 'body' }[] {
    const fields: { field: string; location: 'query' | 'path' | 'header' | 'body' }[] = [];

    // Add parameters
    if (operation.parameters) {
        for (const param of operation.parameters) {
            const location = param.in as 'query' | 'path' | 'header';
            if (['query', 'path', 'header'].includes(param.in)) {
                fields.push({ field: param.name, location });
            }
        }
    }

    // Add request body fields (if JSON schema)
    if (operation.requestBody?.schema?.properties) {
        const schema = operation.requestBody.schema;
        for (const propName of Object.keys(schema.properties)) {
            fields.push({ field: propName, location: 'body' });
        }
    }

    return fields;
}

/**
 * Check if operation requires authentication.
 */
function requiresAuth(operation: Operation): boolean {
    return !!(operation.security && operation.security.length > 0);
}

/**
 * Generate security test cases for an operation.
 */
function generateTestsForOperation(
    operation: Operation,
    strategy: SecurityTestStrategy,
): SecurityTestCase[] {
    const testCases: SecurityTestCase[] = [];
    const targetFields = getTargetFields(operation);
    const opId = operation.operationId || `${operation.method}_${operation.path}`;

    // Generate tests for each enabled type
    for (const testType of strategy.testTypes) {
        const payloadTemplates = getPayloadsByType(testType);
        const severity = getSeverity(testType);

        // Special handling for certain test types
        if (testType === 'auth_bypass' && !requiresAuth(operation)) {
            continue; // Skip auth bypass for public endpoints
        }

        if (testType === 'cors') {
            // CORS tests don't need field injection
            testCases.push({
                id: generateId(),
                operationId: opId,
                method: operation.method,
                path: operation.path,
                testType: 'cors',
                severity: 'medium',
                name: `CORS Misconfiguration - ${opId}`,
                description: 'Test for CORS policy vulnerabilities',
                payloads: corsTestScenarios.map(scenario => ({
                    attackType: 'cors' as SecurityTestType,
                    targetField: 'Origin',
                    payload: scenario.origin,
                    location: 'header' as const,
                    description: scenario.description,
                })),
                expectedStatusCodes: [401, 403],
                tags: ['security', 'cors', operation.method.toLowerCase()],
            });
            continue;
        }

        if (testType === 'rate_limit') {
            // Rate limit test is special
            testCases.push({
                id: generateId(),
                operationId: opId,
                method: operation.method,
                path: operation.path,
                testType: 'rate_limit',
                severity: 'low',
                name: `Rate Limiting - ${opId}`,
                description: 'Test if rate limiting is enforced',
                payloads: [],
                expectedStatusCodes: [429],
                tags: ['security', 'rate-limit', operation.method.toLowerCase()],
            });
            continue;
        }

        if (testType === 'method_tampering') {
            // Method tampering test
            const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD'];
            const illegalMethods = methods.filter(m => m !== operation.method.toUpperCase());

            testCases.push({
                id: generateId(),
                operationId: opId,
                method: operation.method,
                path: operation.path,
                testType: 'method_tampering',
                severity: 'low',
                name: `HTTP Method Tampering - ${opId}`,
                description: 'Test for unauthorized HTTP methods',
                payloads: illegalMethods.map(m => ({
                    attackType: 'method_tampering' as SecurityTestType,
                    targetField: 'method',
                    payload: m,
                    location: 'header' as const,
                    description: `Try ${m} instead of ${operation.method}`,
                })),
                expectedStatusCodes: [405, 404],
                tags: ['security', 'method-tampering', operation.method.toLowerCase()],
            });
            continue;
        }

        // For injection-type tests, create test for each field
        for (const target of targetFields) {
            const payloads: SecurityPayload[] = payloadTemplates.map(pt => ({
                ...pt,
                targetField: target.field,
                location: target.location,
            }));

            if (payloads.length > 0) {
                testCases.push({
                    id: generateId(),
                    operationId: opId,
                    method: operation.method,
                    path: operation.path,
                    testType,
                    severity,
                    name: `${testType.toUpperCase().replace('_', ' ')} on ${target.field} - ${opId}`,
                    description: `Test ${target.field} for ${testType} vulnerability`,
                    payloads,
                    expectedStatusCodes: [400, 422],
                    tags: ['security', testType.replace('_', '-'), operation.method.toLowerCase()],
                });
            }
        }
    }

    return testCases;
}

/**
 * Generate security tests for a specification.
 */
export function generateSecurityTests(input: GenerateSecurityTestsInput): GenerateSecurityTestsOutput {
    const { spec, strategy: strategyName = 'standard', operationIds, customStrategy } = input;

    // Get base strategy
    const baseStrategy = SecurityStrategies[strategyName];
    const strategy: SecurityTestStrategy = customStrategy
        ? { ...baseStrategy, ...customStrategy }
        : baseStrategy;

    // Filter operations if specific IDs provided
    const operations = operationIds
        ? spec.operations.filter(op =>
            operationIds.includes(op.operationId || `${op.method}_${op.path}`)
        )
        : spec.operations;

    // Generate tests for each operation
    const allTestCases: SecurityTestCase[] = [];
    for (const operation of operations) {
        const tests = generateTestsForOperation(operation, strategy);
        allTestCases.push(...tests);
    }

    // Build summary
    const byType: Record<SecurityTestType, number> = {} as Record<SecurityTestType, number>;
    const bySeverity: Record<SecuritySeverity, number> = {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        info: 0,
    };

    for (const test of allTestCases) {
        byType[test.testType] = (byType[test.testType] || 0) + 1;
        bySeverity[test.severity]++;
    }

    return {
        specId: spec.id,
        specTitle: spec.title,
        strategy: strategy.name,
        testCases: allTestCases,
        summary: {
            totalTests: allTestCases.length,
            byType,
            bySeverity,
            operationsCovered: operations.length,
        },
    };
}

export default generateSecurityTests;
