/**
 * GraphQL Routes.
 * Defines API endpoints for GraphQL schema parsing and test generation.
 */
import { Router } from 'express';
import {
    parseSchema,
    getSchema,
    listSchemas,
    generateTests,
    generateCode,
} from '../controllers/graphql.controller';

const router = Router();

/**
 * POST /graphql/parse
 * Parse GraphQL SDL into normalized schema.
 * 
 * Body:
 * {
 *   "sdl": "type Query { users: [User!]! } ...",
 *   "name": "My API"  // optional
 * }
 */
router.post('/parse', parseSchema);

/**
 * GET /graphql/schemas
 * List all parsed GraphQL schemas.
 */
router.get('/schemas', listSchemas);

/**
 * GET /graphql/schemas/:id
 * Get a specific GraphQL schema by ID.
 */
router.get('/schemas/:id', getSchema);

/**
 * POST /graphql/generate-tests
 * Generate test cases for GraphQL operations.
 * 
 * Body:
 * {
 *   "schemaId": "schema-123",  // OR provide sdl
 *   "sdl": "...",
 *   "includeQueries": true,
 *   "includeMutations": true,
 *   "operationNames": ["getUser", "createUser"]  // optional filter
 * }
 */
router.post('/generate-tests', generateTests);

/**
 * POST /graphql/generate-code
 * Generate executable test code for GraphQL operations.
 * 
 * Body:
 * {
 *   "schemaId": "schema-123",  // OR provide sdl
 *   "endpoint": "https://api.example.com/graphql",
 *   "authHeader": "Bearer token",  // optional
 *   "includeQueries": true,
 *   "includeMutations": true
 * }
 */
router.post('/generate-code', generateCode);

export default router;
