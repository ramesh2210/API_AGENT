/**
 * Generate Feature Files Use Case.
 * Converts Swagger/OpenAPI operations to Gherkin (.feature) files.
 * 
 * Phase 3 - Generator APIs
 */
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation } from '../../domain/models/Operation';
import { SpecRepository } from '../../domain/repositories/SpecRepository';
import logger from '../../infrastructure/logging/Logger';

/**
 * Feature file output.
 */
export interface FeatureFileOutput {
    filename: string;
    content: string;
    operationCount: number;
    scenarioCount: number;
}

/**
 * Feature generation options.
 */
export interface FeatureGenerationOptions {
    /** Group features by tag or path */
    groupBy: 'tag' | 'path' | 'operation';
    /** Include background section */
    includeBackground: boolean;
    /** Include data tables for request body */
    includeDataTables: boolean;
    /** Include scenario outlines for parameterized tests */
    includeScenarioOutlines: boolean;
    /** Language for feature keywords */
    language: 'en' | 'de' | 'fr' | 'es';
}

const DEFAULT_OPTIONS: FeatureGenerationOptions = {
    groupBy: 'tag',
    includeBackground: true,
    includeDataTables: true,
    includeScenarioOutlines: false,
    language: 'en',
};

/**
 * Get an example value for a schema field
 */
function getExampleValue(schema: any, fieldName: string): string {
    if (schema.example !== undefined) return String(schema.example);
    if (schema.default !== undefined) return String(schema.default);

    switch (schema.type) {
        case 'string':
            if (schema.format === 'email') return 'user@example.com';
            if (schema.format === 'date') return '2024-01-01';
            if (schema.format === 'date-time') return '2024-01-01T00:00:00Z';
            if (schema.format === 'uuid') return '550e8400-e29b-41d4-a716-446655440000';
            return `test_${fieldName}`;
        case 'integer':
        case 'number':
            return '1';
        case 'boolean':
            return 'true';
        case 'array':
            return '[]';
        case 'object':
            return '{}';
        default:
            return `<${fieldName}>`;
    }
}

/**
 * Get human-readable name for error status codes
 */
function getErrorScenarioName(statusCode: number): string {
    const names: Record<number, string> = {
        400: 'Bad Request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not Found',
        405: 'Method Not Allowed',
        409: 'Conflict',
        422: 'Unprocessable Entity',
        429: 'Too Many Requests',
    };
    return names[statusCode] || `Error ${statusCode}`;
}

/**
 * Generate Gherkin feature files from operations.
 */
export function generateFeatureContent(
    operations: Operation[],
    featureName: string,
    baseUrl: string,
    options: FeatureGenerationOptions = DEFAULT_OPTIONS
): string {
    const lines: string[] = [];

    // Feature header
    lines.push(`@api @${featureName.toLowerCase().replace(/\s+/g, '_')}`);
    lines.push(`Feature: ${featureName}`);
    lines.push(`  As an API consumer`);
    lines.push(`  I want to test ${featureName} endpoints`);
    lines.push(`  So that I can ensure the API works correctly`);
    lines.push('');

    // Background section
    if (options.includeBackground) {
        lines.push('  Background:');
        lines.push(`    Given the API base URL is "${baseUrl}"`);
        lines.push('    And I have valid authentication credentials');
        lines.push('');
    }

    // Generate scenarios for each operation
    for (const op of operations) {
        const scenario = generateScenario(op, options);
        lines.push(...scenario);
        lines.push('');
    }

    return lines.join('\n');
}

/**
 * Generate a scenario for an operation.
 */
function generateScenario(
    op: Operation,
    options: FeatureGenerationOptions
): string[] {
    const lines: string[] = [];
    const tags = op.tags.map(t => `@${t.toLowerCase()}`).join(' ');
    const methodTag = `@${op.method.toLowerCase()}`;

    lines.push(`  ${tags} ${methodTag}`);
    lines.push(`  Scenario: ${op.summary || `${op.method} ${op.path}`}`);

    // Given: Setup
    if (op.parameters.length > 0) {
        const pathParams = op.parameters.filter(p => p.in === 'path');
        const queryParams = op.parameters.filter(p => p.in === 'query');
        const headerParams = op.parameters.filter(p => p.in === 'header');

        for (const param of pathParams) {
            lines.push(`    Given I have path parameter "${param.name}" set to "<${param.name}>"`);
        }
        for (const param of queryParams) {
            lines.push(`    And I have query parameter "${param.name}" set to "<${param.name}>"`);
        }
        for (const param of headerParams) {
            lines.push(`    And I have header "${param.name}" set to "<${param.name}>"`);
        }
    }

    // Given: Request body
    if (op.requestBody) {
        if (options.includeDataTables && op.requestBody.schema?.properties) {
            lines.push(`    And I have the following request body:`);
            lines.push(`      | field | value |`);

            // Extract fields from schema
            const properties = op.requestBody.schema.properties;
            const required = op.requestBody.schema.required || [];

            for (const [fieldName, fieldSchema] of Object.entries(properties) as [string, any][]) {
                const isRequired = required.includes(fieldName);
                const exampleValue = getExampleValue(fieldSchema, fieldName);
                const reqMarker = isRequired ? ' *' : '';
                lines.push(`      | ${fieldName}${reqMarker} | ${exampleValue} |`);
            }
        } else if (options.includeDataTables) {
            lines.push(`    And I have the following request body:`);
            lines.push(`      | field | value |`);
            lines.push(`      | (dynamic) | <value> |`);
        } else {
            lines.push(`    And I have a valid request body for "${op.operationId}"`);
        }
    }

    // When: Execute
    lines.push(`    When I send a ${op.method} request to "${op.path}"`);

    // Then: Verify response
    const successResponse = op.responses.find(r => r.statusCode >= 200 && r.statusCode < 300);
    const statusCode = successResponse?.statusCode || 200;
    lines.push(`    Then the response status code should be ${statusCode}`);
    lines.push(`    And the response should have a valid JSON body`);

    // Additional assertions based on response
    if (successResponse?.description) {
        lines.push(`    # Expected: ${successResponse.description}`);
    }

    // Add negative test scenarios for 4xx responses
    const errorResponses = op.responses.filter(r => r.statusCode >= 400 && r.statusCode < 500);
    for (const errorResp of errorResponses) {
        lines.push('');
        lines.push(`  @negative @${op.method.toLowerCase()}`);
        lines.push(`  Scenario: ${op.summary || op.operationId} - ${errorResp.statusCode} ${getErrorScenarioName(errorResp.statusCode)}`);

        if (errorResp.statusCode === 401) {
            lines.push(`    Given I have invalid authentication credentials`);
        } else if (errorResp.statusCode === 403) {
            lines.push(`    Given I have valid authentication but insufficient permissions`);
        } else if (errorResp.statusCode === 404) {
            lines.push(`    Given I have path parameter "${op.parameters.find(p => p.in === 'path')?.name || 'id'}" set to "non_existent_id"`);
        } else {
            lines.push(`    Given I have an invalid request`);
        }

        lines.push(`    When I send a ${op.method} request to "${op.path}"`);
        lines.push(`    Then the response status code should be ${errorResp.statusCode}`);
        if (errorResp.description) {
            lines.push(`    # Expected: ${errorResp.description}`);
        }
    }

    return lines;
}

/**
 * Group operations by tag.
 */
function groupByTag(operations: Operation[]): Map<string, Operation[]> {
    const groups = new Map<string, Operation[]>();

    for (const op of operations) {
        const tag = op.tags[0] || 'default';
        if (!groups.has(tag)) {
            groups.set(tag, []);
        }
        groups.get(tag)!.push(op);
    }

    return groups;
}

/**
 * Group operations by path prefix.
 */
function groupByPath(operations: Operation[]): Map<string, Operation[]> {
    const groups = new Map<string, Operation[]>();

    for (const op of operations) {
        const pathParts = op.path.split('/').filter(Boolean);
        const prefix = pathParts[0] || 'root';
        if (!groups.has(prefix)) {
            groups.set(prefix, []);
        }
        groups.get(prefix)!.push(op);
    }

    return groups;
}

/**
 * Generate feature files from a specification.
 */
export async function generateFeatureFiles(
    specId: string,
    specRepository: SpecRepository,
    options: Partial<FeatureGenerationOptions> = {}
): Promise<FeatureFileOutput[]> {
    logger.info('Generating feature files', { specId });

    const spec = await specRepository.getById(specId);
    if (!spec) {
        throw new Error(`Spec not found: ${specId}`);
    }

    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    const baseUrl = spec.servers?.[0] || 'https://api.example.com';
    const features: FeatureFileOutput[] = [];

    // Group operations
    let groups: Map<string, Operation[]>;
    if (mergedOptions.groupBy === 'tag') {
        groups = groupByTag(spec.operations);
    } else if (mergedOptions.groupBy === 'path') {
        groups = groupByPath(spec.operations);
    } else {
        // One feature per operation
        groups = new Map();
        for (const op of spec.operations) {
            groups.set(op.operationId, [op]);
        }
    }

    // Generate feature files
    for (const [groupName, ops] of groups) {
        const featureName = groupName.charAt(0).toUpperCase() + groupName.slice(1);
        const content = generateFeatureContent(ops, featureName, baseUrl, mergedOptions);
        const filename = `${groupName.toLowerCase().replace(/[^a-z0-9]/g, '_')}.feature`;

        features.push({
            filename,
            content,
            operationCount: ops.length,
            scenarioCount: ops.length,
        });
    }

    logger.info('Feature files generated', {
        specId,
        featureCount: features.length,
        totalScenarios: features.reduce((sum, f) => sum + f.scenarioCount, 0),
    });

    return features;
}

export default generateFeatureFiles;
