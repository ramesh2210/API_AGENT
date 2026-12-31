/**
 * Flattened POJO Strategy.
 * Flattens nested structures into single-level POJOs.
 * 
 * Pure decision logic - no generators, no file writing.
 */
import { Strategy } from '../Strategy';
import { PojoDecision, PojoInput } from './SchemaPojoStrategy';

/**
 * Flattened POJO strategy.
 * Flattens deeply nested structures for simpler consumption.
 */
export class FlattenedPojoStrategy implements Strategy<PojoInput, PojoDecision> {
    readonly name = 'flattened';
    readonly description = 'Flattens nested structures into single-level POJOs';

    apply(input: PojoInput): PojoDecision {
        const { language } = input;

        return {
            nestingMode: 'flatten',
            generateBuilders: true,
            generateValidation: false,  // Less strict for flattened
            generateJsonAnnotations: true,
            generateEqualsHashCode: language === 'java',
            maxNestingDepth: 1,  // Maximum flattening
            namingConvention: language === 'java' ? 'camelCase' : 'camelCase',
        };
    }
}

export default FlattenedPojoStrategy;
