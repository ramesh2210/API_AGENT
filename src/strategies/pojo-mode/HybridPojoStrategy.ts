/**
 * Hybrid POJO Strategy.
 * Balances schema accuracy with usability - some flattening, some nesting.
 * 
 * Pure decision logic - no generators, no file writing.
 */
import { Strategy } from '../Strategy';
import { PojoDecision, PojoInput } from './SchemaPojoStrategy';

/**
 * Hybrid POJO strategy.
 * Balances schema accuracy with practical usability.
 */
export class HybridPojoStrategy implements Strategy<PojoInput, PojoDecision> {
    readonly name = 'hybrid';
    readonly description = 'Balances schema accuracy with usability - moderate flattening';

    apply(input: PojoInput): PojoDecision {
        const { language } = input;

        return {
            nestingMode: 'inline',  // Inline simple nested types
            generateBuilders: true,
            generateValidation: true,
            generateJsonAnnotations: true,
            generateEqualsHashCode: language === 'java',
            maxNestingDepth: 3,  // Flatten after 3 levels
            namingConvention: 'camelCase',
        };
    }
}

export default HybridPojoStrategy;
