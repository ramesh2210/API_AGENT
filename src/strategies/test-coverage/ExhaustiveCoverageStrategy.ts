/**
 * Exhaustive Coverage Strategy.
 * Maximum test coverage - all test types including security and boundary.
 * 
 * Pure decision logic - no generators, no file writing.
 */
import { Strategy } from '../Strategy';
import { Operation } from '../../domain/models/Operation';
import { CoverageDecision, CoverageInput } from './BasicCoverageStrategy';

/**
 * Exhaustive coverage strategy.
 * Generates comprehensive test coverage for critical systems.
 */
export class ExhaustiveCoverageStrategy implements Strategy<CoverageInput, CoverageDecision> {
    readonly name = 'exhaustive';
    readonly description = 'Maximum test coverage - all test types including security and boundary';

    apply(input: CoverageInput): CoverageDecision {
        const { operations, excludeTags } = input;

        // Only exclude explicitly excluded tags
        let filteredOps = operations;

        if (excludeTags?.length) {
            filteredOps = filteredOps.filter(
                op => !op.tags.some(t => excludeTags.includes(t))
            );
        }

        return {
            operationsToTest: filteredOps.map(op => op.operationId),
            testTypes: ['happy', 'validation', 'error', 'boundary', 'security'],
            variationsPerEndpoint: 5,
            includeAuthTests: true,
            includeRateLimitTests: true,
            includeNegativeTests: true,
        };
    }
}

export default ExhaustiveCoverageStrategy;
