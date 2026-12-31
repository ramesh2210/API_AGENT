/**
 * Standard Coverage Strategy.
 * Balanced test coverage - happy path + validation + common errors.
 * 
 * Pure decision logic - no generators, no file writing.
 */
import { Strategy } from '../Strategy';
import { Operation } from '../../domain/models/Operation';
import { CoverageDecision, CoverageInput } from './BasicCoverageStrategy';

/**
 * Standard coverage strategy.
 * Generates balanced test coverage for most use cases.
 */
export class StandardCoverageStrategy implements Strategy<CoverageInput, CoverageDecision> {
    readonly name = 'standard';
    readonly description = 'Balanced test coverage - happy path, validation, and common errors';

    apply(input: CoverageInput): CoverageDecision {
        const { operations, priorityTags, excludeTags } = input;

        // Filter operations
        let filteredOps = operations;

        if (excludeTags?.length) {
            filteredOps = filteredOps.filter(
                op => !op.tags.some(t => excludeTags.includes(t))
            );
        }

        if (priorityTags?.length) {
            // Prioritize but include all
            const prioritized = filteredOps.filter(
                op => op.tags.some(t => priorityTags.includes(t))
            );
            const others = filteredOps.filter(
                op => !op.tags.some(t => priorityTags.includes(t))
            );
            filteredOps = [...prioritized, ...others];
        }

        return {
            operationsToTest: filteredOps.map(op => op.operationId),
            testTypes: ['happy', 'validation', 'error'],
            variationsPerEndpoint: 3,
            includeAuthTests: true,
            includeRateLimitTests: false,
            includeNegativeTests: true,
        };
    }
}

export default StandardCoverageStrategy;
