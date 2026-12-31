/**
 * Strategy Selector.
 * Factory for selecting the appropriate strategy based on configuration.
 * 
 * Pure decision logic - no generators, no file writing.
 */
import { CoverageLevel, PojoMode } from './Strategy';
import { BasicCoverageStrategy, StandardCoverageStrategy, ExhaustiveCoverageStrategy, CoverageDecision, CoverageInput } from './test-coverage';
import { SchemaPojoStrategy, HybridPojoStrategy, FlattenedPojoStrategy, PojoDecision, PojoInput } from './pojo-mode';
import { Strategy } from './Strategy';

/**
 * Get coverage strategy by level.
 */
export function getCoverageStrategy(
    level: CoverageLevel
): Strategy<CoverageInput, CoverageDecision> {
    switch (level) {
        case 'basic':
            return new BasicCoverageStrategy();
        case 'standard':
            return new StandardCoverageStrategy();
        case 'exhaustive':
            return new ExhaustiveCoverageStrategy();
        default:
            return new StandardCoverageStrategy();
    }
}

/**
 * Get POJO strategy by mode.
 */
export function getPojoStrategy(
    mode: PojoMode
): Strategy<PojoInput, PojoDecision> {
    switch (mode) {
        case 'schema':
            return new SchemaPojoStrategy();
        case 'hybrid':
            return new HybridPojoStrategy();
        case 'flattened':
            return new FlattenedPojoStrategy();
        default:
            return new HybridPojoStrategy();
    }
}

/**
 * List all available coverage strategies.
 */
export function listCoverageStrategies(): { name: CoverageLevel; description: string }[] {
    return [
        { name: 'basic', description: new BasicCoverageStrategy().description },
        { name: 'standard', description: new StandardCoverageStrategy().description },
        { name: 'exhaustive', description: new ExhaustiveCoverageStrategy().description },
    ];
}

/**
 * List all available POJO strategies.
 */
export function listPojoStrategies(): { name: PojoMode; description: string }[] {
    return [
        { name: 'schema', description: new SchemaPojoStrategy().description },
        { name: 'hybrid', description: new HybridPojoStrategy().description },
        { name: 'flattened', description: new FlattenedPojoStrategy().description },
    ];
}

export default {
    getCoverageStrategy,
    getPojoStrategy,
    listCoverageStrategies,
    listPojoStrategies,
};
