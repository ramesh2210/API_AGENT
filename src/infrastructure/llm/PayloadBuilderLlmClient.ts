/**
 * Payload Builder LLM Client
 * 
 * Uses configurable LLM providers (Groq, OpenRouter, OpenAI, Ollama) to
 * generate realistic request payloads from JSON schemas.
 * 
 * Core execution logic works without LLM (LLM is a helper, not a dependency).
 */

import {
  LlmProvider,
  LlmProviderType,
  getDefaultProvider,
  createProvider,
  LlmProviderConfig,
} from './providers';
import logger from '../logging/Logger';

/**
 * Options for building payloads
 */
export interface BuildPayloadOptions {
  schema?: any;
  hints?: Record<string, any>;
  operationContext?: {
    operationId?: string;
    method?: string;
    path?: string;
    summary?: string;
    description?: string;
    parameters?: Array<{
      name: string;
      in: string;
      required?: boolean;
      description?: string;
      schema?: any;
    }>;
  };
}

/**
 * Payload Builder LLM Client
 * 
 * Provides LLM-assisted payload generation with fallback to schema-based generation.
 */
export class PayloadBuilderLlmClient {
  private provider: LlmProvider | null = null;

  constructor(provider?: LlmProvider) {
    this.provider = provider || null;
  }

  /**
   * Initialize with default provider from environment
   */
  initializeFromEnv(): void {
    this.provider = getDefaultProvider();
    if (this.provider) {
      logger.info('PayloadBuilderLlmClient initialized', {
        provider: this.provider.providerType,
        model: this.provider.model,
      });
    }
  }

  /**
   * Set a specific provider
   */
  setProvider(provider: LlmProvider): void {
    this.provider = provider;
    logger.info('PayloadBuilderLlmClient provider set', {
      provider: provider.providerType,
      model: provider.model,
    });
  }

  /**
   * Create and set a provider by type
   */
  useProvider(type: LlmProviderType, config?: LlmProviderConfig): void {
    this.provider = createProvider(type, config);
  }

  /**
   * Check if LLM is available
   */
  isLlmAvailable(): boolean {
    return this.provider !== null && this.provider.isConfigured();
  }

  /**
   * Ask the configured LLM for a JSON answer to an arbitrary prompt
   * (used by features such as API chaining that need their own prompts).
   */
  async generateJson<T = any>(prompt: string, systemPrompt?: string): Promise<T> {
    if (!this.isLlmAvailable()) {
      throw new Error('LLM provider not configured');
    }
    return this.provider!.generateJson<T>(prompt, systemPrompt);
  }

  /**
   * Get current provider info
   */
  getProviderInfo(): { type: string; model: string } | null {
    if (!this.provider) return null;
    return {
      type: this.provider.providerType,
      model: this.provider.model,
    };
  }

  /**
   * Build payload from schema with optional LLM assistance
   * 
   * 1. First tries to use schema examples/defaults
   * 2. Falls back to naive type-based generation
   * 3. If LLM is available and hints are provided, enriches with LLM
   */
  async buildFromSchema(options: BuildPayloadOptions): Promise<any> {
    const { schema, hints, operationContext } = options;

    // If no schema but LLM is available with hints, generate from operation context
    if (!schema) {
      if (this.isLlmAvailable() && hints && Object.keys(hints).length > 0 && operationContext) {
        logger.info('No schema provided, generating payload with LLM from operation context', {
          method: operationContext.method,
          path: operationContext.path,
        });
        try {
          return await this.generateFromContext(hints, operationContext);
        } catch (error: any) {
          logger.warn('Failed to generate payload from context with LLM', { error: error.message });
          return null;
        }
      }
      return null;
    }

    // Step 1: Check for explicit examples
    if (schema.example !== undefined) {
      logger.info('Using schema example for payload');
      return schema.example;
    }

    // Step 2: Build payload from schema structure
    const schemaPayload = this.buildFromSchemaStructure(schema);

    // Step 3: If LLM is available and hints suggest enrichment, use LLM
    if (this.isLlmAvailable() && hints && Object.keys(hints).length > 0) {
      try {
        logger.info('Attempting LLM enrichment for payload', { hints });
        const enrichedPayload = await this.enrichWithLlm(schema, schemaPayload, hints, operationContext);
        return enrichedPayload;
      } catch (error: any) {
        logger.warn('LLM enrichment failed, using schema payload', { error: error.message });
        return schemaPayload;
      }
    }

    return schemaPayload;
  }

  /**
   * Generate payload using LLM directly
   */
  async generateWithLlm(options: BuildPayloadOptions): Promise<any> {
    if (!this.isLlmAvailable()) {
      throw new Error('LLM provider not configured');
    }

    const { schema, hints, operationContext } = options;

    const systemPrompt = `You are an API payload generator. Generate realistic, valid JSON payloads for API requests based on JSON schemas.

Rules:
- Generate valid JSON that matches the schema
- Use realistic values appropriate for the API context
- Follow any hints provided for specific fields
- Include all required fields
- Use appropriate data types`;

    const userPrompt = this.buildLlmPrompt(schema, hints, operationContext);

    try {
      const payload = await this.provider!.generateJson(userPrompt, systemPrompt);
      logger.info('LLM payload generation successful');
      return payload;
    } catch (error: any) {
      logger.error('LLM payload generation failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Build payload from schema structure (naive approach)
   */
  private buildFromSchemaStructure(schema: any): any {
    if (schema.example !== undefined) return schema.example;
    if (schema.default !== undefined) return schema.default;

    if (schema.type === 'object' && schema.properties) {
      const result: any = {};
      for (const [key, propSchema] of Object.entries(schema.properties)) {
        result[key] = this.buildFromSchemaStructure(propSchema as any);
      }
      return result;
    }

    if (schema.type === 'array' && schema.items) {
      return [this.buildFromSchemaStructure(schema.items)];
    }

    // Primitive types with sensible defaults
    switch (schema.type) {
      case 'string':
        if (schema.enum) return schema.enum[0];
        if (schema.format === 'email') return 'user@example.com';
        if (schema.format === 'date') return '2024-01-01';
        if (schema.format === 'date-time') return '2024-01-01T00:00:00Z';
        if (schema.format === 'uri' || schema.format === 'url') return 'https://example.com';
        if (schema.format === 'uuid') return '550e8400-e29b-41d4-a716-446655440000';
        return '';
      case 'number':
      case 'integer':
        if (schema.minimum !== undefined) return schema.minimum;
        if (schema.maximum !== undefined) return Math.min(schema.maximum, 100);
        return 0;
      case 'boolean':
        return false;
      case 'null':
        return null;
      default:
        return null;
    }
  }

  /**
   * Generate payload from operation context only (no schema)
   */
  private async generateFromContext(
    hints: Record<string, any>,
    operationContext: any
  ): Promise<any> {
    logger.info('Generating from context with hints:', { hints, operationContext });

    // Extract path parameters from the path
    const pathParamMatches = operationContext.path?.match(/\{([^}]+)\}/g) || [];
    const pathParamNames = pathParamMatches.map((match: string) => match.replace(/[{}]/g, ''));

    // Extract query and other parameters from operation definition
    const queryParams = operationContext.parameters?.filter((p: any) => p.in === 'query') || [];
    const pathParams = operationContext.parameters?.filter((p: any) => p.in === 'path') || [];

    const isGetRequest = operationContext.method === 'GET' || operationContext.method === 'HEAD';
    const isDeleteRequest = operationContext.method === 'DELETE';

    const systemPrompt = `You are an API payload generator for ServiceNow and other APIs. Generate realistic, varied JSON payloads based on context.

Rules:
- Analyze the API operation (method, path, summary) to understand what resource is being created/updated/queried
- Pay special attention to path parameters to understand the resource type
- Use the hints (locale, domain, additional context) to generate appropriate field values
- Generate realistic field names specific to the resource type (e.g., for incident: short_description, description, urgency, impact, priority, category, caller_id, assigned_to)
- Use VARIED, realistic values - don't repeat the same data each time
- For GET/DELETE requests: focus on pathParams and queryParams (no body needed)
- For POST/PUT/PATCH: include body payload plus pathParams if needed
- Return ONLY valid JSON in this structure: { "body": {...}, "pathParams": {...}, "queryParams": {...} }
- The "body" should contain the request payload (null for GET/DELETE)
- The "pathParams" should contain suggested values for path parameters, matching each declared type exactly (integer ids must be plain numbers like 1 or 10)
- The "queryParams" should contain suggested values for query parameters (for GET requests)
- No explanations, just the JSON`;

    const tableName = operationContext.path?.match(/\{tableName\}/) ? 'incident table' : '';
    
    let parametersInfo = '';
    if (pathParams.length > 0) {
      parametersInfo += `\n- Path Parameters: ${pathParams.map((p: any) => `${p.name} [type: ${p.schema?.type || 'string'}${p.schema?.format ? ', format: ' + p.schema.format : ''}${p.schema?.enum ? ', one of: ' + p.schema.enum.join('|') : ''}]${p.required ? ' (required)' : ''}: ${p.description || 'no description'}`).join(', ')}`;
    }
    if (queryParams.length > 0) {
      parametersInfo += `\n- Query Parameters: ${queryParams.map((p: any) => `${p.name} [type: ${p.schema?.type || 'string'}${p.schema?.format ? ', format: ' + p.schema.format : ''}${p.schema?.enum ? ', one of: ' + p.schema.enum.join('|') : ''}]${p.required ? ' (required)' : ''}: ${p.description || 'no description'}`).join(', ')}`;
    }

    const userPrompt = `API Operation:
- Method: ${operationContext.method || 'unknown'}
- Path: ${operationContext.path || 'unknown'}${tableName ? ` (${tableName})` : ''}
- Summary: ${operationContext.summary || 'No summary available'}
${operationContext.description ? `- Description: ${operationContext.description}` : ''}${parametersInfo}

User Hints:
${JSON.stringify(hints, null, 2)}

Generate a realistic, varied JSON response with:
${isGetRequest || isDeleteRequest ? 
  `1. "body": null (${operationContext.method} requests don't have bodies)
2. "pathParams": suggested values for path parameters ${pathParams.length > 0 ? `(${pathParams.map((p: any) => p.name).join(', ')})` : ''}
3. "queryParams": suggested values for query parameters ${queryParams.length > 0 ? `(${queryParams.map((p: any) => p.name).join(', ')})` : '(ONLY the declared query parameters - do not invent new ones)'}` 
  : 
  `1. "body": the request payload for this ${operationContext.method} request
2. "pathParams": suggested values for path parameters ${pathParams.length > 0 ? `(${pathParams.map((p: any) => p.name).join(', ')})` : ''}`
}

Use different values each time to provide variety:`;

    return await this.provider!.generateJson(userPrompt, systemPrompt);
  }

  /**
   * Enrich schema payload using LLM
   */
  private async enrichWithLlm(
    schema: any,
    schemaPayload: any,
    hints: Record<string, any>,
    operationContext?: any
  ): Promise<any> {
    const systemPrompt = `You are an API payload enricher. Given a JSON schema, a base payload, and hints, generate an improved payload with realistic values.

Rules:
- Start with the base payload structure
- Replace placeholder values with realistic data
- Follow the hints for context-specific values
- Ensure all required fields are populated
- Return valid JSON only`;

    const userPrompt = `Schema:
${JSON.stringify(schema, null, 2)}

Base Payload:
${JSON.stringify(schemaPayload, null, 2)}

Hints:
${JSON.stringify(hints, null, 2)}

${operationContext ? `API Context:
- Operation: ${operationContext.operationId || 'unknown'}
- Method: ${operationContext.method || 'unknown'}
- Path: ${operationContext.path || 'unknown'}
- Summary: ${operationContext.summary || 'unknown'}` : ''}

Generate an enriched payload with realistic values:`;

    return await this.provider!.generateJson(userPrompt, systemPrompt);
  }

  /**
   * Build LLM prompt for payload generation
   */
  private buildLlmPrompt(
    schema: any,
    hints?: Record<string, any>,
    operationContext?: any
  ): string {
    let prompt = `Generate a realistic JSON payload for the following schema:

${JSON.stringify(schema, null, 2)}`;

    if (hints && Object.keys(hints).length > 0) {
      prompt += `\n\nHints for generating values:
${JSON.stringify(hints, null, 2)}`;
    }

    if (operationContext) {
      prompt += `\n\nAPI Context:
- Operation: ${operationContext.operationId || 'unknown'}
- Method: ${operationContext.method || 'unknown'}
- Path: ${operationContext.path || 'unknown'}
- Summary: ${operationContext.summary || 'unknown'}`;
    }

    prompt += '\n\nGenerate the JSON payload:';

    return prompt;
  }

  /**
   * Suggest path parameter values using LLM
   * 
   * @param operationPath - API path with parameters (e.g., "/api/now/table/{tableName}")
   * @param missingParams - List of missing parameter names (e.g., ["tableName"])
   * @param context - Additional context for generating suggestions
   * @returns Suggested path parameter values
   */
  async suggestPathParams(
    operationPath: string,
    missingParams: string[],
    context?: {
      specTitle?: string;
      operationSummary?: string;
      operationDescription?: string;
      hints?: Record<string, any>;
    }
  ): Promise<Record<string, string>> {
    if (!this.provider || !this.isLlmAvailable()) {
      logger.warn('LLM not available for path parameter suggestion');
      // Return placeholder values
      const placeholders: Record<string, string> = {};
      for (const param of missingParams) {
        placeholders[param] = `<${param}>`;
      }
      return placeholders;
    }

    const systemPrompt = `You are an API testing assistant. Given an API operation path with missing parameters, suggest realistic values based on the context provided.

IMPORTANT:
- Return ONLY a valid JSON object with parameter names as keys and suggested values as strings
- Do NOT include any markdown formatting, code blocks, or explanatory text
- Values should be realistic and match the parameter name semantics
- For database/resource identifiers, use common names from the domain`;

    let userPrompt = `Operation Path: ${operationPath}\n\nMissing Parameters: ${missingParams.join(', ')}\n\n`;

    if (context) {
      if (context.specTitle) {
        userPrompt += `API Specification: ${context.specTitle}\n`;
      }
      if (context.operationSummary) {
        userPrompt += `Operation Summary: ${context.operationSummary}\n`;
      }
      if (context.operationDescription) {
        userPrompt += `Description: ${context.operationDescription}\n`;
      }
      if (context.hints && Object.keys(context.hints).length > 0) {
        userPrompt += `\nContext Hints:\n${JSON.stringify(context.hints, null, 2)}\n`;
      }
    }

    userPrompt += `\nSuggest values for these path parameters as a JSON object:`;

    logger.info('LLM: Suggesting path parameters', {
      operationPath,
      missingParams,
      context,
    });

    try {
      const suggestions = await this.provider.generateJson(userPrompt, systemPrompt);
      logger.info('LLM: Path parameter suggestions generated', { suggestions });
      return suggestions;
    } catch (error) {
      logger.error('LLM: Failed to suggest path parameters', { error });
      // Return placeholder values on error
      const placeholders: Record<string, string> = {};
      for (const param of missingParams) {
        placeholders[param] = `<${param}>`;
      }
      return placeholders;
    }
  }
}

// Default instance (can be initialized with provider later)
const defaultClient = new PayloadBuilderLlmClient();

// Try to initialize from environment on module load
try {
  defaultClient.initializeFromEnv();
} catch (error) {
  // Silently fail - LLM is optional
}

export default defaultClient;

