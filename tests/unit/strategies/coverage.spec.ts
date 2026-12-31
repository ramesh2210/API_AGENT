/**
 * Unit Tests: Coverage Strategies
 */
import {
    BasicCoverageStrategy,
    StandardCoverageStrategy,
    ExhaustiveCoverageStrategy,
    CoverageInput
} from '../../../src/strategies/test-coverage';
import { Operation } from '../../../src/domain/models/Operation';

describe('Coverage Strategies', () => {
    // Sample operations for testing
    const mockOperations: Operation[] = [
        {
            operationId: 'getUsers',
            method: 'GET',
            path: '/users',
            tags: ['users'],
            parameters: [],
            responses: [],
        },
        {
            operationId: 'createUser',
            method: 'POST',
            path: '/users',
            tags: ['users'],
            parameters: [],
            responses: [],
            security: [{ bearerAuth: [] }],
        },
        {
            operationId: 'getProducts',
            method: 'GET',
            path: '/products',
            tags: ['products'],
            parameters: [],
            responses: [],
        },
    ];

    const input: CoverageInput = {
        operations: mockOperations,
    };

    describe('BasicCoverageStrategy', () => {
        const strategy = new BasicCoverageStrategy();

        it('should have correct name and description', () => {
            expect(strategy.name).toBe('basic');
            expect(strategy.description).toContain('Minimal');
        });

        it('should return only happy path tests', () => {
            const decision = strategy.apply(input);

            expect(decision.testTypes).toEqual(['happy']);
            expect(decision.variationsPerEndpoint).toBe(1);
        });

        it('should not include auth or rate limit tests', () => {
            const decision = strategy.apply(input);

            expect(decision.includeAuthTests).toBe(false);
            expect(decision.includeRateLimitTests).toBe(false);
            expect(decision.includeNegativeTests).toBe(false);
        });

        it('should filter by excludeTags', () => {
            const filteredInput: CoverageInput = {
                operations: mockOperations,
                excludeTags: ['products'],
            };

            const decision = strategy.apply(filteredInput);

            expect(decision.operationsToTest).not.toContain('getProducts');
            expect(decision.operationsToTest).toContain('getUsers');
        });

        it('should filter by priorityTags', () => {
            const priorityInput: CoverageInput = {
                operations: mockOperations,
                priorityTags: ['users'],
            };

            const decision = strategy.apply(priorityInput);

            expect(decision.operationsToTest).toContain('getUsers');
            expect(decision.operationsToTest).toContain('createUser');
            expect(decision.operationsToTest).not.toContain('getProducts');
        });
    });

    describe('StandardCoverageStrategy', () => {
        const strategy = new StandardCoverageStrategy();

        it('should have correct name and description', () => {
            expect(strategy.name).toBe('standard');
            expect(strategy.description).toContain('Balanced');
        });

        it('should return happy, validation, and error tests', () => {
            const decision = strategy.apply(input);

            expect(decision.testTypes).toContain('happy');
            expect(decision.testTypes).toContain('validation');
            expect(decision.testTypes).toContain('error');
        });

        it('should include 3 variations per endpoint', () => {
            const decision = strategy.apply(input);
            expect(decision.variationsPerEndpoint).toBe(3);
        });

        it('should include auth and negative tests', () => {
            const decision = strategy.apply(input);

            expect(decision.includeAuthTests).toBe(true);
            expect(decision.includeNegativeTests).toBe(true);
            expect(decision.includeRateLimitTests).toBe(false);
        });
    });

    describe('ExhaustiveCoverageStrategy', () => {
        const strategy = new ExhaustiveCoverageStrategy();

        it('should have correct name and description', () => {
            expect(strategy.name).toBe('exhaustive');
            expect(strategy.description).toContain('Maximum');
        });

        it('should return all test types including security and boundary', () => {
            const decision = strategy.apply(input);

            expect(decision.testTypes).toContain('happy');
            expect(decision.testTypes).toContain('validation');
            expect(decision.testTypes).toContain('error');
            expect(decision.testTypes).toContain('boundary');
            expect(decision.testTypes).toContain('security');
        });

        it('should include 5 variations per endpoint', () => {
            const decision = strategy.apply(input);
            expect(decision.variationsPerEndpoint).toBe(5);
        });

        it('should include all test types', () => {
            const decision = strategy.apply(input);

            expect(decision.includeAuthTests).toBe(true);
            expect(decision.includeRateLimitTests).toBe(true);
            expect(decision.includeNegativeTests).toBe(true);
        });
    });
});
