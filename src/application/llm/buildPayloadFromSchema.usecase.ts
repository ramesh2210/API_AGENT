import { SpecRepository } from '../../domain/repositories/SpecRepository';
import { PayloadBuilderLlmClient } from '../../infrastructure/llm/PayloadBuilderLlmClient';
import { NotFoundError } from '../../core/errors/NotFoundError';
import { ValidationError } from '../../core/errors/ValidationError';
import { Operation } from '../../domain/models/Operation';
import { 
  generatePlaceholder, 
  getExampleOrDefault, 
  getRequiredProperties, 
  hasExample, 
  hasDefault,
  JsonSchema 
} from '../../utils/schemaUtils';
import logger from '../../infrastructure/logging/Logger';

export type PayloadMode = 'schema-only' | 'schema-with-llm';

export interface BuildPayloadHints {
  locale?: string;
  domain?: string;
  [key: string]: any;
}

export interface BuildPayloadInput {
  specId: string;
  operationId: string;
  mode: PayloadMode;
  hints?: BuildPayloadHints;
}

export interface PayloadSource {
  type: 'schema-example' | 'schema-default' | 'schema-placeholder' | 'llm-assisted';
  details?: string;
}

export interface MissingFieldInfo {
  field: string;
  path: string;
  schema: JsonSchema;
}

export interface BuildPayloadOutput {
  payload: any;
  pathParams?: Record<string, string>; // LLM-suggested path parameter values
  queryParams?: Record<string, string>; // LLM-suggested query parameter values
  source: PayloadSource;
  metadata: {
    operationId: string;
    method: string;
    path: string;
    contentType?: string;
    missingFields?: MissingFieldInfo[];
    llmUsed: boolean;
  };
}

/**
 * Phase 9 Use Case: Build request payload from schema with optional LLM assistance.
 * 
 * Algorithm:
 * 1. Try to build payload purely from schema & examples (schema-only mode).
 * 2. If mode is 'schema-with-llm', identify missing required fields with no examples/defaults.
 * 3. Call PayloadBuilderLlmClient only for those missing fields/schemas.
 * 4. Return example request body with source metadata.
 * 
 * Core execution logic works without LLM (LLM is a helper, not a dependency).
 */
export class BuildPayloadFromSchemaUseCase {
  constructor(
    private specRepository: SpecRepository,
    private llmClient: PayloadBuilderLlmClient
  ) {}

  async execute(input: BuildPayloadInput): Promise<BuildPayloadOutput> {
    const { specId, operationId, mode, hints } = input;

    logger.info('BuildPayloadFromSchema: Starting', { specId, operationId, mode });

    // Step 1: Fetch spec and operation
    const spec = await this.specRepository.getById(specId);
    if (!spec) {
      throw new NotFoundError(`Spec not found: ${specId}`);
    }

    const operation = spec.operations.find((op) => op.operationId === operationId);
    if (!operation) {
      throw new NotFoundError(`Operation not found: ${operationId} in spec ${specId}`);
    }

    // Step 2: Check if operation has a request body
    if (!operation.requestBody) {
      logger.info('BuildPayloadFromSchema: No request body for operation', { operationId, method: operation.method });
      
      // For GET/DELETE/HEAD requests, use LLM to generate path params and query params
      if (mode === 'schema-with-llm' && (operation.method === 'GET' || operation.method === 'DELETE' || operation.method === 'HEAD')) {
        logger.info('BuildPayloadFromSchema: Using LLM to suggest parameters for GET/DELETE/HEAD', { operationId });
        try {
          const llmPayload = await this.llmClient.buildFromSchema({
            schema: undefined,
            hints: hints,
            operationContext: {
              operationId,
              method: operation.method,
              path: operation.path,
              summary: operation.summary,
              description: operation.description,
              parameters: operation.parameters, // Include path and query params
            },
          });

          const { pathParams, queryParams } = this.sanitizeParams(operation, llmPayload?.pathParams, llmPayload?.queryParams);

          logger.info('BuildPayloadFromSchema: LLM suggested parameters', { 
            operationId,
            hasPathParams: !!pathParams,
            hasQueryParams: !!queryParams,
          });

          return {
            payload: null, // No body for GET/DELETE
            pathParams: pathParams,
            queryParams: queryParams,
            source: { 
              type: 'llm-assisted', 
              details: 'Parameters suggested by LLM for GET/DELETE/HEAD request' 
            },
            metadata: {
              operationId,
              method: operation.method,
              path: operation.path,
              llmUsed: true,
            },
          };
        } catch (error) {
          logger.warn('BuildPayloadFromSchema: LLM call failed for parameter generation', { 
            operationId, 
            error: error instanceof Error ? error.message : String(error) 
          });
        }
      }

      // Default: No body – still suggest path/query params from the schema
      const derived = this.paramsFromSchema(operation);
      return {
        payload: null,
        pathParams: derived.pathParams,
        queryParams: derived.queryParams,
        source: { type: 'schema-placeholder', details: 'No request body schema' },
        metadata: {
          operationId,
          method: operation.method,
          path: operation.path,
          llmUsed: false,
        },
      };
    }

    const { requestBody } = operation;
    const schema = requestBody.schema;
    const contentType = requestBody.contentType || 'application/json';

    // Step 3: Check for explicit example in request body
    if (requestBody.example !== undefined) {
      logger.info('BuildPayloadFromSchema: Using explicit example from requestBody', { operationId });
      return {
        payload: requestBody.example,
        source: { type: 'schema-example', details: 'RequestBody.example' },
        metadata: {
          operationId,
          method: operation.method,
          path: operation.path,
          contentType,
          llmUsed: false,
        },
      };
    }

    // Step 4: Handle case when no schema is defined
    if (!schema) {
      if (mode === 'schema-with-llm') {
        // No schema but LLM mode - let LLM generate based on operation context
        logger.info('BuildPayloadFromSchema: No schema, calling LLM with operation context', { operationId });
        try {
          const llmPayload = await this.llmClient.buildFromSchema({
            schema: undefined,
            hints: hints,
            operationContext: {
              operationId,
              method: operation.method,
              path: operation.path,
              summary: operation.summary,
              description: operation.description,
            },
          });

          if (!llmPayload) {
            logger.warn('BuildPayloadFromSchema: LLM returned null, returning empty payload', { operationId });
            return {
              payload: {},
              source: { type: 'schema-placeholder', details: 'LLM returned no payload, no schema available' },
              metadata: {
                operationId,
                method: operation.method,
                path: operation.path,
                contentType,
                llmUsed: false,
              },
            };
          }

          // LLM response structure: { body: {...}, pathParams: {...} }
          const responseBody = llmPayload.body || llmPayload;
          const { pathParams } = this.sanitizeParams(operation, llmPayload.pathParams, undefined);

          logger.info('BuildPayloadFromSchema: LLM generated payload without schema', { 
            operationId, 
            hasPathParams: !!pathParams 
          });

          return {
            payload: responseBody,
            pathParams: pathParams,
            source: { 
              type: 'llm-assisted', 
              details: 'Generated by LLM (no schema available)' 
            },
            metadata: {
              operationId,
              method: operation.method,
              path: operation.path,
              contentType,
              llmUsed: true,
            },
          };
        } catch (error) {
          logger.warn('BuildPayloadFromSchema: LLM call failed, returning empty payload', { 
            operationId, 
            error: error instanceof Error ? error.message : String(error) 
          });
          return {
            payload: {},
            source: { type: 'schema-placeholder', details: 'LLM failed, no schema available' },
            metadata: {
              operationId,
              method: operation.method,
              path: operation.path,
              contentType,
              llmUsed: false,
            },
          };
        }
      }
      
      // Schema-only mode or LLM not requested
      logger.info('BuildPayloadFromSchema: No schema defined for request body', { operationId });
      return {
        payload: {},
        source: { type: 'schema-placeholder', details: 'No schema defined' },
        metadata: {
          operationId,
          method: operation.method,
          path: operation.path,
          contentType,
          llmUsed: false,
        },
      };
    }
    
    const schemaPayload = this.buildFromSchemaOnly(schema);
    if (mode === 'schema-only') {
      logger.info('BuildPayloadFromSchema: Using schema-only payload', { operationId, mode });
      const derived = this.paramsFromSchema(operation);
      return {
        payload: schemaPayload.payload,
        pathParams: derived.pathParams,
        queryParams: derived.queryParams,
        source: schemaPayload.source,
        metadata: {
          operationId,
          method: operation.method,
          path: operation.path,
          contentType,
          llmUsed: false,
        },
      };
    }

    // Step 5: Schema-with-LLM mode - identify missing required fields
    const derivedParams = this.paramsFromSchema(operation);
    const missingFields = this.identifyMissingRequiredFields(schema, schemaPayload.payload);

    if (missingFields.length === 0) {
      logger.info('BuildPayloadFromSchema: No missing required fields, using schema payload', { operationId });
      return {
        payload: schemaPayload.payload,
        pathParams: derivedParams.pathParams,
        queryParams: derivedParams.queryParams,
        source: schemaPayload.source,
        metadata: {
          operationId,
          method: operation.method,
          path: operation.path,
          contentType,
          missingFields: [],
          llmUsed: false,
        },
      };
    }

    // Step 6: Call LLM to enrich missing fields
    logger.info('BuildPayloadFromSchema: Missing required fields, calling LLM', { 
      operationId, 
      missingFieldCount: missingFields.length 
    });

    try {
      const llmPayload = await this.llmClient.buildFromSchema({
        schema,
        hints: {
          ...hints,
          operation: {
            method: operation.method,
            path: operation.path,
            summary: operation.summary,
          },
          missingFields: missingFields.map(f => f.field),
        },
      });

      // Merge LLM payload with schema payload (LLM takes precedence for missing fields)
      const mergedPayload = this.mergePayloads(schemaPayload.payload, llmPayload, missingFields);

      logger.info('BuildPayloadFromSchema: LLM enrichment successful', { operationId });

      return {
        payload: mergedPayload,
        pathParams: derivedParams.pathParams,
        queryParams: derivedParams.queryParams,
        source: { 
          type: 'llm-assisted', 
          details: `LLM enriched ${missingFields.length} required field(s)` 
        },
        metadata: {
          operationId,
          method: operation.method,
          path: operation.path,
          contentType,
          missingFields,
          llmUsed: true,
        },
      };
    } catch (error) {
      logger.warn('BuildPayloadFromSchema: LLM call failed, falling back to schema payload', { 
        operationId, 
        error: error instanceof Error ? error.message : String(error) 
      });

      // Fallback to schema-only payload if LLM fails
      return {
        payload: schemaPayload.payload,
        pathParams: derivedParams.pathParams,
        queryParams: derivedParams.queryParams,
        source: { 
          type: 'schema-placeholder', 
          details: 'LLM failed, using schema placeholders' 
        },
        metadata: {
          operationId,
          method: operation.method,
          path: operation.path,
          contentType,
          missingFields,
          llmUsed: false,
        },
      };
    }
  }

  /**
   * Keep only parameters the spec declares, and replace LLM values whose type
   * doesn't match (e.g. 'pet-123' for an integer id) with schema-derived ones.
   */
  private sanitizeParams(
    operation: Operation,
    llmPath?: Record<string, any>,
    llmQuery?: Record<string, any>
  ): { pathParams?: Record<string, string>; queryParams?: Record<string, any> } {
    const derived = this.paramsFromSchema(operation);
    const fits = (schema: any, v: any): boolean => {
      if (v === undefined || v === null || v === '') return false;
      const t = schema?.type;
      if (t === 'integer') return /^-?\d+$/.test(String(v));
      if (t === 'number') return !isNaN(Number(v));
      if (t === 'boolean') return ['true', 'false'].includes(String(v).toLowerCase());
      if (schema?.enum && Array.isArray(schema.enum)) return schema.enum.map(String).includes(String(v));
      return true;
    };
    const pathParams: Record<string, string> = {};
    const queryParams: Record<string, any> = {};
    for (const p of operation.parameters || []) {
      if (p.in === 'path') {
        const v = llmPath?.[p.name];
        if (fits(p.schema, v)) pathParams[p.name] = String(v);
        else if (derived.pathParams?.[p.name] !== undefined) pathParams[p.name] = derived.pathParams[p.name];
      } else if (p.in === 'query') {
        const v = llmQuery?.[p.name];
        const itemSchema = (p.schema as any)?.type === 'array' ? (p.schema as any).items : p.schema;
        const ok = Array.isArray(v) ? v.every((x) => fits(itemSchema, x)) : fits(itemSchema, v);
        if (ok) queryParams[p.name] = v;
        else if (derived.queryParams?.[p.name] !== undefined) queryParams[p.name] = derived.queryParams[p.name];
      }
    }
    return {
      pathParams: Object.keys(pathParams).length ? pathParams : undefined,
      queryParams: Object.keys(queryParams).length ? queryParams : undefined,
    };
  }

  /**
   * Derive path/query parameter values from parameter examples or schema
   * placeholders (used when no LLM is involved).
   */
  private paramsFromSchema(operation: Operation): {
    pathParams?: Record<string, string>;
    queryParams?: Record<string, any>;
  } {
    const pathParams: Record<string, string> = {};
    const queryParams: Record<string, any> = {};
    for (const p of operation.parameters || []) {
      if (p.in !== 'path' && !(p.in === 'query' && p.required)) continue;
      let value: any = p.example;
      if (value === undefined) {
        const schema: any = p.schema || { type: 'string' };
        value = schema.type === 'array'
          ? [generatePlaceholder(schema.items || { type: 'string' }, p.name)].flat()
          : generatePlaceholder(schema.type ? schema : { type: 'string' }, p.name);
      }
      if (p.in === 'path') pathParams[p.name] = String(value);
      else queryParams[p.name] = value;
    }
    return {
      pathParams: Object.keys(pathParams).length ? pathParams : undefined,
      queryParams: Object.keys(queryParams).length ? queryParams : undefined,
    };
  }

  /**
   * Build payload purely from schema examples, defaults, and placeholders.
   * No LLM calls.
   */
  private buildFromSchemaOnly(schema: JsonSchema | undefined): { payload: any; source: PayloadSource } {
    if (!schema) {
      return { payload: {}, source: { type: 'schema-placeholder', details: 'No schema' } };
    }
    // Check for top-level example or default
    const exampleOrDefault = getExampleOrDefault(schema);
    if (exampleOrDefault !== undefined) {
      if (hasExample(schema)) {
        return { payload: exampleOrDefault, source: { type: 'schema-example', details: 'Schema.example' } };
      }
      if (hasDefault(schema)) {
        return { payload: exampleOrDefault, source: { type: 'schema-default', details: 'Schema.default' } };
      }
    }

    // Generate placeholder from schema structure
    const placeholder = generatePlaceholder(schema);
    return { 
      payload: placeholder, 
      source: { type: 'schema-placeholder', details: 'Generated from schema structure' } 
    };
  }

  /**
   * Identify fields that have no examples or defaults – the schema can only
   * produce generic placeholders for these, so in 'schema-with-llm' mode the
   * LLM is asked for realistic values. Required fields come first.
   */
  private identifyMissingRequiredFields(
    schema: JsonSchema,
    _generatedPayload: any
  ): MissingFieldInfo[] {
    const missing: MissingFieldInfo[] = [];

    if (!schema.properties) {
      return missing;
    }

    const fieldNames = Array.from(
      new Set([...getRequiredProperties(schema), ...Object.keys(schema.properties)])
    );

    for (const propName of fieldNames) {
      const propSchema = schema.properties[propName];
      if (!propSchema) continue;

      const hasValue = hasExample(propSchema) || hasDefault(propSchema);
      if (!hasValue) {
        missing.push({
          field: propName,
          path: propName,
          schema: propSchema,
        });
      }
    }

    return missing;
  }

  /**
   * Merge schema payload with LLM payload.
   * LLM values take precedence for missing fields.
   */
  private mergePayloads(
    schemaPayload: any, 
    llmPayload: any, 
    missingFields: MissingFieldInfo[]
  ): any {
    if (!schemaPayload || typeof schemaPayload !== 'object') {
      return llmPayload;
    }

    if (!llmPayload || typeof llmPayload !== 'object') {
      return schemaPayload;
    }

    const merged = { ...schemaPayload };

    // Override only missing fields with LLM values
    for (const { field } of missingFields) {
      if (llmPayload[field] !== undefined) {
        merged[field] = llmPayload[field];
      }
    }

    return merged;
  }
}
