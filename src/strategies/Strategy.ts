/**
 * Strategy Interface.
 * Base interface for all strategy types.
 * 
 * Strategies contain pure decision logic - no generation, no file I/O.
 */

/**
 * Base strategy interface.
 */
export interface Strategy<TInput, TOutput> {
    /** Strategy identifier */
    readonly name: string;
    /** Strategy description */
    readonly description: string;
    /** Apply the strategy to input and return decision output */
    apply(input: TInput): TOutput;
}

/**
 * Coverage level for test generation.
 */
export type CoverageLevel = 'basic' | 'standard' | 'exhaustive';

/**
 * POJO generation mode.
 */
export type PojoMode = 'schema' | 'hybrid' | 'flattened';

/**
 * Strategy context for decision making.
 */
export interface StrategyContext {
    /** Coverage level */
    coverageLevel: CoverageLevel;
    /** POJO generation mode */
    pojoMode: PojoMode;
    /** Additional configuration */
    config?: Record<string, any>;
}

export default Strategy;
