/**
 * Utility functions for working with JSON Schema objects.
 * Useful for extracting examples, defaults, and building payloads.
 */

export interface JsonSchema {
  type?: string;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
  required?: string[];
  example?: any;
  default?: any;
  enum?: any[];
  format?: string;
  $ref?: string;
  allOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
}

/**
 * Check if a schema has an example value.
 */
export function hasExample(schema: JsonSchema | undefined): boolean {
  return schema?.example !== undefined;
}

/**
 * Check if a schema has a default value.
 */
export function hasDefault(schema: JsonSchema | undefined): boolean {
  return schema?.default !== undefined;
}

/**
 * Get the example or default value from a schema, if available.
 */
export function getExampleOrDefault(schema: JsonSchema | undefined): any | undefined {
  if (!schema) return undefined;
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  return undefined;
}

/**
 * Generate a naive placeholder value based on schema type.
 * Used when no example or default is available.
 */
function stringForName(name?: string): string {
  const n = (name || '').toLowerCase();
  if (n.includes('email')) return 'user@example.com';
  if (n.includes('phone')) return '+1-555-0100';
  if (n.includes('url') || n.includes('uri')) return 'https://example.com';
  if (n === 'username' || n.endsWith('username')) return 'testuser';
  if (n.includes('password')) return 'P@ssw0rd123';
  if (n.includes('firstname')) return 'John';
  if (n.includes('lastname')) return 'Doe';
  if (n === 'status') return 'available';
  if (n.includes('name')) return 'Sample Name';
  return name ? `sample_${name}` : 'sample';
}

export function generatePlaceholder(schema: JsonSchema | undefined, name?: string, depth = 0): any {
  if (!schema) return {};
  if (depth > 8) return null; // guard against deeply recursive schemas
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;

  if (schema.enum && schema.enum.length > 0) {
    return schema.enum[0];
  }

  if (schema.allOf && schema.allOf.length > 0) {
    const merged: Record<string, any> = {};
    for (const part of schema.allOf) {
      const v = generatePlaceholder(part, name, depth + 1);
      if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(merged, v);
    }
    return merged;
  }
  const variant = (schema.oneOf && schema.oneOf[0]) || (schema.anyOf && schema.anyOf[0]);
  if (variant) return generatePlaceholder(variant, name, depth + 1);

  const type = schema.type || (schema.properties ? 'object' : schema.items ? 'array' : undefined);

  switch (type) {
    case 'string':
      if (schema.format === 'email') return 'user@example.com';
      if (schema.format === 'date') return '2025-01-01';
      if (schema.format === 'date-time') return '2025-01-01T00:00:00Z';
      if (schema.format === 'uuid') return '3fa85f64-5717-4562-b3fc-2c963f66afa6';
      if (schema.format === 'uri' || schema.format === 'url') return 'https://example.com';
      if (schema.format === 'binary' || schema.format === 'byte') return 'c2FtcGxl';
      return stringForName(name);
    case 'number':
      return 1.5;
    case 'integer':
      return 1;
    case 'boolean':
      return true;
    case 'file':
      return 'sample-file-content';
    case 'array':
      if (schema.items) {
        return [generatePlaceholder(schema.items, name, depth + 1)];
      }
      return [];
    case 'object':
      if (schema.properties) {
        const obj: Record<string, any> = {};
        for (const [key, propSchema] of Object.entries(schema.properties)) {
          obj[key] = generatePlaceholder(propSchema, key, depth + 1);
        }
        return obj;
      }
      return {};
    default:
      return null;
  }
}

/**
 * List required property names from a schema.
 */
export function getRequiredProperties(schema: JsonSchema): string[] {
  return schema.required || [];
}

/**
 * Check if a property is required.
 */
export function isRequired(schema: JsonSchema, propertyName: string): boolean {
  return (schema.required || []).includes(propertyName);
}

/**
 * Resolve a simple $ref (assumes definitions are passed separately).
 * This is a naive implementation — full $ref resolution requires more context.
 */
export function resolveRef(ref: string, definitions: Record<string, JsonSchema>): JsonSchema | undefined {
  // e.g., "#/definitions/Pet" or "#/components/schemas/Pet"
  const parts = ref.split('/');
  const name = parts[parts.length - 1];
  return definitions[name];
}

export default {
  hasExample,
  hasDefault,
  getExampleOrDefault,
  generatePlaceholder,
  getRequiredProperties,
  isRequired,
  resolveRef,
};
