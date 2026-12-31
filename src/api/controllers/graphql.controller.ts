/**
 * GraphQL Controller.
 * Handles HTTP requests for GraphQL schema parsing and test generation.
 * 
 * API layer - thin controller, delegates to use cases.
 */
import { Request, Response, NextFunction } from 'express';
import { parseGraphQLSchema } from '../../infrastructure/graphql/GraphQLSchemaParser';
import { generateGraphQLTests } from '../../application/graphql/generateGraphQLTests.usecase';
import { generateGraphQLTestCode } from '../../application/graphql/generateGraphQLTestCode.usecase';
import { ValidationError } from '../../core/errors/ValidationError';
import { NormalizedGraphQLSchema } from '../../domain/models/GraphQLSchema';

// In-memory store for parsed schemas (will be replaced by repository)
const schemaStore = new Map<string, NormalizedGraphQLSchema>();

/**
 * POST /api/graphql/parse
 * Parse GraphQL SDL into normalized schema.
 */
export async function parseSchema(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const { sdl, name } = req.body;

        if (!sdl) {
            throw new ValidationError('sdl (Schema Definition Language) is required');
        }

        const schema = parseGraphQLSchema(sdl, name);

        // Store for later use
        schemaStore.set(schema.id, schema);

        res.json({
            success: true,
            data: {
                id: schema.id,
                name: schema.name,
                queries: schema.queries.length,
                mutations: schema.mutations.length,
                subscriptions: schema.subscriptions.length,
                types: schema.types.length,
                schema,
            },
        });
    } catch (error) {
        next(error);
    }
}

/**
 * GET /api/graphql/schemas/:id
 * Get a parsed GraphQL schema by ID.
 */
export async function getSchema(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const { id } = req.params;
        const schema = schemaStore.get(id);

        if (!schema) {
            res.status(404).json({
                success: false,
                error: `Schema not found: ${id}`,
            });
            return;
        }

        res.json({
            success: true,
            data: schema,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * GET /api/graphql/schemas
 * List all parsed GraphQL schemas.
 */
export async function listSchemas(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const schemas = Array.from(schemaStore.values()).map(s => ({
            id: s.id,
            name: s.name,
            queries: s.queries.length,
            mutations: s.mutations.length,
            createdAt: s.createdAt,
        }));

        res.json({
            success: true,
            data: schemas,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * POST /api/graphql/generate-tests
 * Generate test cases for a GraphQL schema.
 */
export async function generateTests(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const {
            schemaId,
            sdl,
            name,
            includeQueries = true,
            includeMutations = true,
            includeSubscriptions = false,
            operationNames,
        } = req.body;

        let schema: NormalizedGraphQLSchema;

        if (schemaId) {
            const stored = schemaStore.get(schemaId);
            if (!stored) {
                throw new ValidationError(`Schema not found: ${schemaId}`);
            }
            schema = stored;
        } else if (sdl) {
            schema = parseGraphQLSchema(sdl, name);
            schemaStore.set(schema.id, schema);
        } else {
            throw new ValidationError('Either schemaId or sdl is required');
        }

        const result = generateGraphQLTests({
            schema,
            includeQueries,
            includeMutations,
            includeSubscriptions,
            operationNames,
        });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * POST /api/graphql/generate-code
 * Generate executable test code for GraphQL operations.
 */
export async function generateCode(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const {
            schemaId,
            sdl,
            name,
            endpoint,
            authHeader,
            includeQueries = true,
            includeMutations = true,
            operationNames,
        } = req.body;

        if (!endpoint) {
            throw new ValidationError('endpoint is required');
        }

        let schema: NormalizedGraphQLSchema;

        if (schemaId) {
            const stored = schemaStore.get(schemaId);
            if (!stored) {
                throw new ValidationError(`Schema not found: ${schemaId}`);
            }
            schema = stored;
        } else if (sdl) {
            schema = parseGraphQLSchema(sdl, name);
            schemaStore.set(schema.id, schema);
        } else {
            throw new ValidationError('Either schemaId or sdl is required');
        }

        // Generate test cases
        const testsResult = generateGraphQLTests({
            schema,
            includeQueries,
            includeMutations,
            includeSubscriptions: false,
            operationNames,
        });

        // Generate code
        const codeResult = generateGraphQLTestCode({
            testCases: testsResult.testCases,
            endpoint,
            authHeader,
        });

        res.json({
            success: true,
            data: {
                ...testsResult,
                ...codeResult,
            },
        });
    } catch (error) {
        next(error);
    }
}

export default {
    parseSchema,
    getSchema,
    listSchemas,
    generateTests,
    generateCode,
};
