/**
 * Security Routes.
 * Defines API endpoints for security test generation.
 */
import { Router } from 'express';
import {
    generateSecurityTestCases,
    generateSecurityCode,
    listStrategies,
} from '../controllers/security.controller';

const router = Router();

/**
 * POST /security/generate
 * Generate security test cases for a specification.
 * 
 * Body:
 * {
 *   "specId": "spec-123",
 *   "strategy": "standard",  // basic | standard | exhaustive
 *   "operationIds": ["GET_/users", "POST_/login"],  // optional
 *   "customStrategy": { ... }  // optional overrides
 * }
 */
router.post('/generate', generateSecurityTestCases);

/**
 * POST /security/generate-code
 * Generate executable security test code.
 * 
 * Body:
 * {
 *   "specId": "spec-123",
 *   "strategy": "standard",
 *   "baseUrl": "https://api.example.com",
 *   "outputFormat": "jest-axios",  // jest-axios | jest-fetch
 *   "includeComments": true
 * }
 */
router.post('/generate-code', generateSecurityCode);

/**
 * GET /security/strategies
 * List available security testing strategies.
 */
router.get('/strategies', listStrategies);

export default router;
