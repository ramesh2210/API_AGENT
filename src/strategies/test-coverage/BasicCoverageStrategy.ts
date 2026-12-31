/**
 * Basic Coverage Strategy.
 * Minimal test coverage - happy path only.
 * 
 * Pure decision logic - no generators, no file writing.
 */
import { Strategy } from '../Strategy';
import { Operation } from '../../domain/models/Operation';

/**
 * Coverage decision output.
 */
export interface CoverageDecision {
    /** Operations to test */
    operationsToTest: string[];
    /** Test types to generate per operation */
    testTypes: ('happy' | 'validation' | 'error' | 'boundary' | 'security')[];
    /** Number of test variations per endpoint */
    variationsPerEndpoint: number;
    /** Include auth tests */
    includeAuthTests: boolean;
    /** Include rate limit tests */
    includeRateLimitTests: boolean;
    /** Include negative tests */
    includeNegativeTests: boolean;
}

/**
 * Coverage strategy input.
 */
export interface CoverageInput {
    operations: Operation[];
    priorityTags?: string[];
    excludeTags?: string[];
}

/**
 * Basic coverage strategy.
 * Generates minimal tests for quick validation.
 */
export class BasicCoverageStrategy implements Strategy<CoverageInput, CoverageDecision> {
    readonly name = 'basic';
    readonly description = 'Minimal test coverage - happy path only';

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
            filteredOps = filteredOps.filter(
                op => op.tags.some(t => priorityTags.includes(t))
            );
        }

        return {
            operationsToTest: filteredOps.map(op => op.operationId),
            testTypes: ['happy'],
            variationsPerEndpoint: 1,
            includeAuthTests: false,
            includeRateLimitTests: false,
            includeNegativeTests: false,
        };
    }
}

export default BasicCoverageStrategy;
