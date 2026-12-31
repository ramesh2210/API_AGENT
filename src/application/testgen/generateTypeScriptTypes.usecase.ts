/**
 * Generate TypeScript Types/Interfaces Use Case.
 * Converts Swagger/OpenAPI schemas to TypeScript interfaces.
 * 
 * Phase 3 - Generator APIs (POJO Generator - TypeScript)
 */
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { SpecRepository } from '../../domain/repositories/SpecRepository';
import logger from '../../infrastructure/logging/Logger';

/**
 * TypeScript type output.
 */
export interface TypeScriptTypeOutput {
    /** Interface name */
    name: string;
    /** Generated TypeScript code */
    code: string;
    /** Source schema name */
    schemaName: string;
}

/**
 * TypeScript generation result.
 */
export interface TypeScriptTypesResult {
    specId: string;
    types: TypeScriptTypeOutput[];
    indexFile: string;
    totalCount: number;
}

/**
 * Generation options.
 */
export interface TypeScriptTypesOptions {
    /** Generate as type aliases instead of interfaces */
    useTypeAliases?: boolean;
    /** Make all properties optional */
    allOptional?: boolean;
    /** Generate JSDoc comments */
    includeJsDoc?: boolean;
    /** Generate Zod schemas alongside types */
    generateZodSchemas?: boolean;
    /** Export format */
    exportFormat?: 'named' | 'default';
    /** Output mode: single file (all in one) or multiple files (one per type) */
    outputMode?: 'single' | 'multiple';
}

const DEFAULT_OPTIONS: TypeScriptTypesOptions = {
    useTypeAliases: false,
    allOptional: false,
    includeJsDoc: true,
    generateZodSchemas: false,
    exportFormat: 'named',
    outputMode: 'single',
};

/**
 * Convert JSON Schema type to TypeScript type.
 */
function jsonTypeToTsType(schema: any, schemaName?: string): string {
    if (!schema) return 'unknown';

    // Handle $ref
    if (schema.$ref) {
        const refName = schema.$ref.split('/').pop();
        return toPascalCase(refName);
    }

    // Handle allOf, oneOf, anyOf
    if (schema.allOf) {
        const types = schema.allOf.map((s: any) => jsonTypeToTsType(s));
        return types.join(' & ');
    }
    if (schema.oneOf || schema.anyOf) {
        const types = (schema.oneOf || schema.anyOf).map((s: any) => jsonTypeToTsType(s));
        return types.join(' | ');
    }

    // Handle enum
    if (schema.enum) {
        if (schema.type === 'string') {
            return schema.enum.map((v: string) => `'${v}'`).join(' | ');
        }
        return schema.enum.join(' | ');
    }

    // Handle type
    switch (schema.type) {
        case 'string':
            if (schema.format === 'date' || schema.format === 'date-time') return 'string'; // ISO date string
            if (schema.format === 'binary') return 'Blob';
            if (schema.format === 'uuid') return 'string';
            return 'string';

        case 'integer':
        case 'number':
            return 'number';

        case 'boolean':
            return 'boolean';

        case 'array':
            const itemType = jsonTypeToTsType(schema.items);
            return `${itemType}[]`;

        case 'object':
            if (schema.properties) {
                // Inline object type
                const props = Object.entries(schema.properties)
                    .map(([key, value]: [string, any]) => {
                        const optional = !(schema.required || []).includes(key) ? '?' : '';
                        return `${key}${optional}: ${jsonTypeToTsType(value)}`;
                    })
                    .join('; ');
                return `{ ${props} }`;
            }
            if (schema.additionalProperties) {
                const valueType = jsonTypeToTsType(schema.additionalProperties);
                return `Record<string, ${valueType}>`;
            }
            return 'Record<string, unknown>';

        default:
            return 'unknown';
    }
}

/**
 * Convert string to PascalCase.
 */
function toPascalCase(str: string): string {
    return str
        .replace(/[-_](.)/g, (_, c) => c.toUpperCase())
        .replace(/^(.)/, (_, c) => c.toUpperCase());
}

/**
 * Generate TypeScript interface from schema.
 */
function generateInterface(
    name: string,
    schema: any,
    options: TypeScriptTypesOptions
): string {
    const lines: string[] = [];
    const properties = schema.properties || {};
    const required = schema.required || [];

    // Add imports if in multiple file mode
    if (options.outputMode === 'multiple') {
        const refs = findAllRefs(schema);
        if (refs.length > 0) {
            refs.forEach(ref => {
                const refName = toPascalCase(ref);
                if (refName !== name) { // Don't import self
                    lines.push(`import { ${refName} } from './${refName}';`);
                }
            });
            lines.push('');
        }
    }

    // JSDoc comment
    if (options.includeJsDoc && schema.description) {
        lines.push(`/**`);
        lines.push(` * ${schema.description}`);
        lines.push(` */`);
    }

    // Interface declaration
    const keyword = options.useTypeAliases ? 'type' : 'interface';
    const assignment = options.useTypeAliases ? ' = ' : ' ';

    lines.push(`export ${keyword} ${name}${assignment}{`);

    // Properties
    for (const [propName, propSchema] of Object.entries(properties) as [string, any][]) {
        const isRequired = required.includes(propName) && !options.allOptional;
        const optional = isRequired ? '' : '?';
        const tsType = jsonTypeToTsType(propSchema);

        // Property JSDoc
        if (options.includeJsDoc && propSchema.description) {
            lines.push(`  /** ${propSchema.description} */`);
        }

        lines.push(`  ${propName}${optional}: ${tsType};`);
    }

    lines.push(`}`);

    return lines.join('\n');
}

/**
 * Find all referenced types in a schema
 */
function findAllRefs(schema: any): string[] {
    const refs: Set<string> = new Set();

    function traverse(obj: any) {
        if (!obj || typeof obj !== 'object') return;

        if (obj.$ref) {
            refs.add(obj.$ref.split('/').pop());
        }

        for (const key in obj) {
            traverse(obj[key]);
        }
    }

    traverse(schema);
    return Array.from(refs);
}

/**
 * Generate Zod schema from interface.
 */
function generateZodSchema(name: string, schema: any, options: TypeScriptTypesOptions): string {
    const lines: string[] = [];
    const properties = schema.properties || {};
    const required = schema.required || [];

    // Add imports if in multiple file mode
    if (options.outputMode === 'multiple') {
        lines.push(`import { z } from 'zod';`);

        const refs = findAllRefs(schema);
        if (refs.length > 0) {
            refs.forEach(ref => {
                const refName = toPascalCase(ref);
                if (refName !== name) {
                    lines.push(`import { ${refName}Schema } from './${refName}';`);
                }
            });
            lines.push('');
        }
    }

    lines.push(`export const ${name}Schema = z.object({`);

    for (const [propName, propSchema] of Object.entries(properties) as [string, any][]) {
        const isRequired = required.includes(propName);
        let zodType = jsonTypeToZodType(propSchema);
        if (!isRequired) {
            zodType += '.optional()';
        }
        lines.push(`  ${propName}: ${zodType},`);
    }

    lines.push(`});`);
    lines.push(`export type ${name} = z.infer<typeof ${name}Schema>;`);

    return lines.join('\n');
}

/**
 * Convert JSON type to Zod type.
 */
function jsonTypeToZodType(schema: any): string {
    if (!schema) return 'z.unknown()';

    if (schema.$ref) {
        const refName = schema.$ref.split('/').pop();
        return `${toPascalCase(refName)}Schema`;
    }

    if (schema.enum) {
        if (schema.type === 'string') {
            return `z.enum([${schema.enum.map((v: string) => `'${v}'`).join(', ')}])`;
        }
        return `z.union([${schema.enum.map((v: any) => `z.literal(${v})`).join(', ')}])`;
    }

    switch (schema.type) {
        case 'string':
            if (schema.format === 'email') return 'z.string().email()';
            if (schema.format === 'uuid') return 'z.string().uuid()';
            if (schema.format === 'uri' || schema.format === 'url') return 'z.string().url()';
            return 'z.string()';
        case 'integer':
            return 'z.number().int()';
        case 'number':
            return 'z.number()';
        case 'boolean':
            return 'z.boolean()';
        case 'array':
            return `z.array(${jsonTypeToZodType(schema.items)})`;
        case 'object':
            if (schema.additionalProperties) {
                return `z.record(${jsonTypeToZodType(schema.additionalProperties)})`;
            }
            return 'z.object({})';
        default:
            return 'z.unknown()';
    }
}

/**
 * Generate TypeScript types from a specification.
 */
export async function generateTypeScriptTypes(
    specId: string,
    specRepository: SpecRepository,
    options: Partial<TypeScriptTypesOptions> = {}
): Promise<TypeScriptTypesResult> {
    logger.info('Generating TypeScript types', { specId });

    const spec = await specRepository.getById(specId);
    if (!spec) {
        throw new Error(`Spec not found: ${specId}`);
    }

    const mergedOptions = { ...DEFAULT_OPTIONS, ...options };
    const types: TypeScriptTypeOutput[] = [];

    // Extract schemas from raw spec (components.schemas for OAS3, definitions for Swagger2)
    const schemas = spec.raw?.components?.schemas || spec.raw?.definitions || {};

    // If no component schemas exist, extract inline schemas from operations
    const hasComponentSchemas = Object.keys(schemas).length > 0;

    if (hasComponentSchemas) {
        // Use component schemas
        for (const [schemaName, schema] of Object.entries(schemas) as [string, any][]) {
            const interfaceName = toPascalCase(schemaName);

            let code: string;
            if (mergedOptions.generateZodSchemas) {
                code = generateZodSchema(interfaceName, schema, mergedOptions);
            } else {
                code = generateInterface(interfaceName, schema, mergedOptions);
            }

            types.push({
                name: interfaceName,
                code,
                schemaName,
            });
        }
    } else {
        // Fallback: Extract inline schemas from operations
        for (const operation of spec.operations || []) {
            const opName = toPascalCase(operation.operationId);

            // Extract request body schema
            if (operation.requestBody?.schema && Object.keys(operation.requestBody.schema).length > 0) {
                const interfaceName = `${opName}Request`;
                const schema = operation.requestBody.schema;

                let code: string;
                if (mergedOptions.generateZodSchemas) {
                    code = generateZodSchema(interfaceName, schema, mergedOptions);
                } else {
                    code = generateInterface(interfaceName, schema, mergedOptions);
                }

                types.push({
                    name: interfaceName,
                    code,
                    schemaName: `${operation.operationId}_request`,
                });
            }

            // Extract response schemas
            const successResponse = operation.responses?.find(r => r.statusCode >= 200 && r.statusCode < 300);
            if (successResponse?.schema && Object.keys(successResponse.schema).length > 0) {
                const interfaceName = `${opName}Response`;
                const schema = successResponse.schema;

                let code: string;
                if (mergedOptions.generateZodSchemas) {
                    code = generateZodSchema(interfaceName, schema, mergedOptions);
                } else {
                    code = generateInterface(interfaceName, schema, mergedOptions);
                }

                types.push({
                    name: interfaceName,
                    code,
                    schemaName: `${operation.operationId}_response`,
                });
            }
        }
    }

    // Generate index file content (barrel output if multiple, or monolithic if single)
    const indexLines: string[] = [
        '/**',
        ` * Auto-generated TypeScript types from ${spec.title} v${spec.version}`,
        ` * Generated: ${new Date().toISOString()}`,
        ' */',
        '',
    ];

    if (mergedOptions.outputMode === 'single') {
        // Monolithic File Mode
        if (mergedOptions.generateZodSchemas) {
            indexLines.push(`import { z } from 'zod';`);
            indexLines.push('');
        }

        for (const type of types) {
            indexLines.push(type.code);
            indexLines.push('');
        }
    } else {
        // Multiple Files Mode - Index just exports everything
        for (const type of types) {
            indexLines.push(`export * from './${type.name}';`);
        }
    }

    const indexFile = indexLines.join('\n');

    logger.info('TypeScript types generated', {
        specId,
        typeCount: types.length,
        mode: mergedOptions.outputMode
    });

    return {
        specId,
        types,
        indexFile,
        totalCount: types.length,
    };
}

export default generateTypeScriptTypes;
