/**
 * Generate GraphQL Tests Use Case.
 * Creates test cases for GraphQL operations.
 * 
 * Application layer - test generation for GraphQL.
 */
import {
    NormalizedGraphQLSchema,
    GraphQLTestCase,
    GraphQLOperation,
    GraphQLArgument,
} from '../../domain/models/GraphQLSchema';
import { generateId } from '../../utils/idGenerator';

/**
 * Input for GraphQL test generation.
 */
export interface GenerateGraphQLTestsInput {
    schema: NormalizedGraphQLSchema;
    includeQueries: boolean;
    includeMutations: boolean;
    includeSubscriptions: boolean;
    operationNames?: string[];
}

/**
 * Output of GraphQL test generation.
 */
export interface GenerateGraphQLTestsOutput {
    schemaId: string;
    schemaName: string;
    testCases: GraphQLTestCase[];
    summary: {
        totalTests: number;
        queryTests: number;
        mutationTests: number;
        subscriptionTests: number;
    };
}

/**
 * Generate sample value for GraphQL type.
 */
function generateSampleValue(typeName: string, argName: string): any {
    const lowerName = argName.toLowerCase();

    // Common field patterns
    if (lowerName.includes('id')) return 'sample-id-123';
    if (lowerName.includes('email')) return 'test@example.com';
    if (lowerName.includes('name')) return 'Test Name';
    if (lowerName.includes('password')) return 'TestPass123!';
    if (lowerName.includes('phone')) return '+1234567890';
    if (lowerName.includes('date')) return new Date().toISOString();
    if (lowerName.includes('url')) return 'https://example.com';

    // Type-based defaults
    switch (typeName) {
        case 'String':
            return 'sample-string';
        case 'Int':
            return 42;
        case 'Float':
            return 3.14;
        case 'Boolean':
            return true;
        case 'ID':
            return 'id-123';
        default:
            return 'value';
    }
}

/**
 * Generate variables object from arguments.
 */
function generateVariables(args: GraphQLArgument[]): Record<string, any> {
    const variables: Record<string, any> = {};

    for (const arg of args) {
        if (arg.isList) {
            variables[arg.name] = [generateSampleValue(arg.typeName, arg.name)];
        } else {
            variables[arg.name] = generateSampleValue(arg.typeName, arg.name);
        }
    }

    return variables;
}

/**
 * Generate GraphQL query string for operation.
 */
function generateQueryString(op: GraphQLOperation): string {
    const opType = op.type.toLowerCase();

    // Build arguments string
    let argsStr = '';
    if (op.arguments.length > 0) {
        const argDefs = op.arguments.map(arg => `$${arg.name}: ${arg.type}`).join(', ');
        const argUsage = op.arguments.map(arg => `${arg.name}: $${arg.name}`).join(', ');
        argsStr = `(${argUsage})`;
    }

    // Build variable definitions
    const varDefs = op.arguments.length > 0
        ? `(${op.arguments.map(a => `$${a.name}: ${a.type}`).join(', ')})`
        : '';

    // Simple field selection (expand in real implementation based on return type)
    const fields = op.isReturnTypeList
        ? `{ id __typename }`
        : `{ __typename }`;

    return `${opType} ${op.name}${varDefs} {
  ${op.name}${argsStr} ${!['String', 'Int', 'Float', 'Boolean', 'ID'].includes(op.returnTypeName) ? fields : ''}
}`.trim();
}

/**
 * Generate test cases for a single operation.
 */
function generateTestsForOperation(op: GraphQLOperation): GraphQLTestCase[] {
    const tests: GraphQLTestCase[] = [];

    // Happy path test
    tests.push({
        id: generateId(),
        operationName: op.name,
        operationType: op.type,
        query: generateQueryString(op),
        variables: generateVariables(op.arguments),
        expectedBehavior: 'success',
        description: `${op.type} ${op.name} - Happy path with valid inputs`,
        tags: ['happy-path', op.type.toLowerCase()],
    });

    // Required field validation test (if has required args)
    const requiredArgs = op.arguments.filter(a => a.isRequired);
    if (requiredArgs.length > 0) {
        tests.push({
            id: generateId(),
            operationName: op.name,
            operationType: op.type,
            query: generateQueryString(op),
            variables: {}, // Empty variables for required field test
            expectedBehavior: 'validation_error',
            description: `${op.type} ${op.name} - Missing required arguments`,
            tags: ['validation', 'required-fields', op.type.toLowerCase()],
        });
    }

    // Null value test for nullable fields
    const nullableArgs = op.arguments.filter(a => !a.isRequired);
    if (nullableArgs.length > 0) {
        const nullVars = generateVariables(op.arguments);
        nullableArgs.forEach(a => { nullVars[a.name] = null; });

        tests.push({
            id: generateId(),
            operationName: op.name,
            operationType: op.type,
            query: generateQueryString(op),
            variables: nullVars,
            expectedBehavior: 'success',
            description: `${op.type} ${op.name} - Nullable arguments set to null`,
            tags: ['nullable', op.type.toLowerCase()],
        });
    }

    return tests;
}

/**
 * Generate GraphQL tests from schema.
 */
export function generateGraphQLTests(input: GenerateGraphQLTestsInput): GenerateGraphQLTestsOutput {
    const {
        schema,
        includeQueries = true,
        includeMutations = true,
        includeSubscriptions = false,
        operationNames,
    } = input;

    const testCases: GraphQLTestCase[] = [];
    let queryTests = 0;
    let mutationTests = 0;
    let subscriptionTests = 0;

    // Filter operations if specific names provided
    const filterOps = (ops: GraphQLOperation[]) =>
        operationNames
            ? ops.filter(op => operationNames.includes(op.name))
            : ops;

    // Generate query tests
    if (includeQueries) {
        for (const query of filterOps(schema.queries)) {
            const tests = generateTestsForOperation(query);
            testCases.push(...tests);
            queryTests += tests.length;
        }
    }

    // Generate mutation tests
    if (includeMutations) {
        for (const mutation of filterOps(schema.mutations)) {
            const tests = generateTestsForOperation(mutation);
            testCases.push(...tests);
            mutationTests += tests.length;
        }
    }

    // Generate subscription tests
    if (includeSubscriptions) {
        for (const sub of filterOps(schema.subscriptions)) {
            const tests = generateTestsForOperation(sub);
            testCases.push(...tests);
            subscriptionTests += tests.length;
        }
    }

    return {
        schemaId: schema.id,
        schemaName: schema.name,
        testCases,
        summary: {
            totalTests: testCases.length,
            queryTests,
            mutationTests,
            subscriptionTests,
        },
    };
}

export default generateGraphQLTests;
