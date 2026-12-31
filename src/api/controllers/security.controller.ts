/**
 * Security Test Controller.
 * Handles HTTP requests for security test generation.
 * 
 * API layer - thin controller, delegates to use cases.
 */
import { Request, Response, NextFunction } from 'express';
import { generateSecurityTests, GenerateSecurityTestsInput } from '../../application/security/generateSecurityTests.usecase';
import { generateSecurityTestCode } from '../../application/security/generateSecurityTestCode.usecase';
import { InMemorySpecRepository } from '../../infrastructure/persistence/InMemorySpecRepository';
import { NotFoundError } from '../../core/errors/NotFoundError';
import { ValidationError } from '../../core/errors/ValidationError';

// Repository instance (will be replaced by DI in future)
const specRepository = new InMemorySpecRepository();

/**
 * POST /api/security/generate
 * Generate security test cases for a specification.
 */
export async function generateSecurityTestCases(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const { specId, strategy, operationIds, customStrategy } = req.body;

        // Validate required fields
        if (!specId) {
            throw new ValidationError('specId is required');
        }

        // Validate strategy
        const validStrategies = ['basic', 'standard', 'exhaustive'];
        if (strategy && !validStrategies.includes(strategy)) {
            throw new ValidationError(`strategy must be one of: ${validStrategies.join(', ')}`);
        }

        // Get spec
        const spec = await specRepository.getById(specId);
        if (!spec) {
            throw new NotFoundError(`Spec not found: ${specId}`);
        }

        // Generate security tests
        const input: GenerateSecurityTestsInput = {
            spec,
            strategy: strategy || 'standard',
            operationIds,
            customStrategy,
        };

        const result = generateSecurityTests(input);

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        next(error);
    }
}

/**
 * POST /api/security/generate-code
 * Generate executable security test code.
 */
export async function generateSecurityCode(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const { specId, strategy, operationIds, baseUrl, outputFormat, includeComments } = req.body;

        // Validate required fields
        if (!specId) {
            throw new ValidationError('specId is required');
        }
        if (!baseUrl) {
            throw new ValidationError('baseUrl is required');
        }

        // Get spec
        const spec = await specRepository.getById(specId);
        if (!spec) {
            throw new NotFoundError(`Spec not found: ${specId}`);
        }

        // Generate security test cases first
        const testsResult = generateSecurityTests({
            spec,
            strategy: strategy || 'standard',
            operationIds,
        });

        // Generate code from test cases
        const codeResult = generateSecurityTestCode({
            testCases: testsResult.testCases,
            baseUrl,
            outputFormat: outputFormat || 'jest-axios',
            includeComments: includeComments !== false,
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

/**
 * GET /api/security/strategies
 * List available security testing strategies.
 */
export async function listStrategies(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const strategies = [
            {
                name: 'basic',
                description: 'Quick scan for common vulnerabilities (SQL injection, XSS, auth bypass)',
                testTypes: ['sql_injection', 'xss', 'auth_bypass'],
            },
            {
                name: 'standard',
                description: 'Common security tests for most APIs',
                testTypes: ['sql_injection', 'xss', 'auth_bypass', 'sensitive_data', 'cors', 'path_traversal'],
            },
            {
                name: 'exhaustive',
                description: 'Full security scan with all test types',
                testTypes: [
                    'sql_injection', 'xss', 'auth_bypass', 'broken_auth',
                    'sensitive_data', 'rate_limit', 'cors', 'header_injection',
                    'path_traversal', 'method_tampering'
                ],
            },
        ];

        res.json({
            success: true,
            data: strategies,
        });
    } catch (error) {
        next(error);
    }
}

export default {
    generateSecurityTestCases,
    generateSecurityCode,
    listStrategies,
};
