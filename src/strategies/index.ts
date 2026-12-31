/**
 * Strategies Module Index.
 * Central export for all strategies.
 */

// Base types
export { Strategy, CoverageLevel, PojoMode, StrategyContext } from './Strategy';

// Coverage strategies
export * from './test-coverage';

// POJO-mode strategies
export * from './pojo-mode';

// Strategy selector
export {
    getCoverageStrategy,
    getPojoStrategy,
    listCoverageStrategies,
    listPojoStrategies
} from './StrategySelector';
