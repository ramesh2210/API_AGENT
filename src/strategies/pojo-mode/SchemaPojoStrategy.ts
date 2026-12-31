/**
 * Schema POJO Strategy.
 * Generates POJOs that directly mirror the JSON Schema structure.
 * 
 * Pure decision logic - no generators, no file writing.
 */
import { Strategy } from '../Strategy';

/**
 * POJO generation decision.
 */
export interface PojoDecision {
    /** How to handle nested objects */
    nestingMode: 'inline' | 'reference' | 'flatten';
    /** Whether to generate builder pattern */
    generateBuilders: boolean;
    /** Whether to generate validation annotations */
    generateValidation: boolean;
    /** Whether to generate JSON annotations */
    generateJsonAnnotations: boolean;
    /** Whether to generate equals/hashCode */
    generateEqualsHashCode: boolean;
    /** Maximum nesting depth (for flattening) */
    maxNestingDepth: number;
    /** Naming convention */
    namingConvention: 'camelCase' | 'PascalCase' | 'snake_case';
}

/**
 * POJO strategy input.
 */
export interface PojoInput {
    schema: any;  // JSON Schema
    language: 'java' | 'typescript' | 'kotlin';
}

/**
 * Schema POJO strategy.
 * Generates POJOs that directly mirror schema structure.
 */
export class SchemaPojoStrategy implements Strategy<PojoInput, PojoDecision> {
    readonly name = 'schema';
    readonly description = 'Generates POJOs that directly mirror the JSON Schema structure';

    apply(input: PojoInput): PojoDecision {
        const { language } = input;

        return {
            nestingMode: 'reference',
            generateBuilders: language === 'java',
            generateValidation: true,
            generateJsonAnnotations: true,
            generateEqualsHashCode: language === 'java',
            maxNestingDepth: 10,
            namingConvention: language === 'java' ? 'camelCase' : 'camelCase',
        };
    }
}

export default SchemaPojoStrategy;
