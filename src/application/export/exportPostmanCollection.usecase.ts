/**
 * Export Postman Collection Use Case.
 * Converts NormalizedSpec to Postman Collection v2.1 format.
 * 
 * Application layer - export functionality.
 */
import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import { Operation, Parameter } from '../../domain/models/Operation';
import {
    PostmanCollection,
    PostmanItem,
    PostmanRequest,
    PostmanUrl,
    PostmanHeader,
    PostmanBody,
    PostmanVariable,
    PostmanAuth,
} from '../../domain/models/PostmanCollection';
import { generateId } from '../../utils/idGenerator';

/**
 * Input for Postman export.
 */
export interface ExportPostmanCollectionInput {
    spec: NormalizedSpec;
    baseUrl?: string;
    collectionName?: string;
    authType?: 'none' | 'bearer' | 'basic' | 'apikey';
    authToken?: string;
    includeExamples?: boolean;
}

/**
 * Output of Postman export.
 */
export interface ExportPostmanCollectionOutput {
    collection: PostmanCollection;
    json: string;
    itemCount: number;
}

/**
 * Generate sample value for parameter.
 */
function generateSampleValue(param: Parameter): string {
    const name = param.name.toLowerCase();

    // Common patterns
    if (name.includes('id')) return '{{id}}';
    if (name.includes('email')) return 'test@example.com';
    if (name.includes('name')) return 'Test Name';
    if (name.includes('date')) return new Date().toISOString().split('T')[0];
    if (name.includes('page')) return '1';
    if (name.includes('limit') || name.includes('size')) return '10';
    if (name.includes('token')) return '{{token}}';

    // Type-based
    if (param.schema?.type === 'integer' || param.schema?.type === 'number') {
        return '1';
    }
    if (param.schema?.type === 'boolean') {
        return 'true';
    }

    return param.example?.toString() || `{{${param.name}}}`;
}

/**
 * Build Postman URL from operation.
 */
function buildUrl(operation: Operation, baseUrl: string): PostmanUrl {
    let rawPath = operation.path;
    const pathVars: { key: string; value: string; description?: string }[] = [];
    const queryParams: { key: string; value: string; description?: string }[] = [];

    // Process parameters
    for (const param of operation.parameters) {
        if (param.in === 'path') {
            // Replace {param} with :param for Postman
            rawPath = rawPath.replace(`{${param.name}}`, `:${param.name}`);
            pathVars.push({
                key: param.name,
                value: generateSampleValue(param),
                description: param.description,
            });
        } else if (param.in === 'query') {
            queryParams.push({
                key: param.name,
                value: generateSampleValue(param),
                description: param.description,
            });
        }
    }

    const raw = queryParams.length > 0
        ? `${baseUrl}${rawPath}?${queryParams.map(q => `${q.key}=${q.value}`).join('&')}`
        : `${baseUrl}${rawPath}`;

    return {
        raw,
        host: ['{{baseUrl}}'],
        path: rawPath.split('/').filter(Boolean),
        query: queryParams.length > 0 ? queryParams : undefined,
        variable: pathVars.length > 0 ? pathVars : undefined,
    };
}

/**
 * Build request body from operation.
 */
function buildBody(operation: Operation): PostmanBody | undefined {
    if (!operation.requestBody) return undefined;

    const contentType = operation.requestBody.contentType || 'application/json';

    if (contentType.includes('json')) {
        // Generate sample JSON
        const sample = operation.requestBody.example ||
            generateSampleJsonFromSchema(operation.requestBody.schema);

        return {
            mode: 'raw',
            raw: JSON.stringify(sample, null, 2),
            options: {
                raw: { language: 'json' },
            },
        };
    }

    return undefined;
}

/**
 * Generate sample JSON from schema.
 */
function generateSampleJsonFromSchema(schema: any): any {
    if (!schema) return {};

    if (schema.example) return schema.example;

    if (schema.type === 'object' && schema.properties) {
        const obj: Record<string, any> = {};
        for (const [key, prop] of Object.entries(schema.properties) as [string, any][]) {
            obj[key] = generateSampleJsonFromSchema(prop);
        }
        return obj;
    }

    if (schema.type === 'array' && schema.items) {
        return [generateSampleJsonFromSchema(schema.items)];
    }

    if (schema.type === 'string') return 'string';
    if (schema.type === 'integer' || schema.type === 'number') return 0;
    if (schema.type === 'boolean') return true;

    return null;
}

/**
 * Build headers from operation.
 */
function buildHeaders(operation: Operation): PostmanHeader[] {
    const headers: PostmanHeader[] = [];

    // Add Content-Type for requests with body
    if (operation.requestBody) {
        headers.push({
            key: 'Content-Type',
            value: operation.requestBody.contentType || 'application/json',
        });
    }

    // Add Accept header
    headers.push({
        key: 'Accept',
        value: 'application/json',
    });

    // Add header parameters
    for (const param of operation.parameters) {
        if (param.in === 'header') {
            headers.push({
                key: param.name,
                value: generateSampleValue(param),
                description: param.description,
            });
        }
    }

    return headers;
}

/**
 * Convert operation to Postman item.
 */
function operationToItem(operation: Operation, baseUrl: string): PostmanItem {
    const request: PostmanRequest = {
        method: operation.method.toUpperCase(),
        header: buildHeaders(operation),
        url: buildUrl(operation, baseUrl),
        body: buildBody(operation),
        description: operation.description || operation.summary,
    };

    return {
        name: operation.operationId || `${operation.method} ${operation.path}`,
        description: operation.description || operation.summary,
        request,
    };
}

/**
 * Build auth configuration.
 */
function buildAuth(authType: string, authToken?: string): PostmanAuth | undefined {
    switch (authType) {
        case 'bearer':
            return {
                type: 'bearer',
                bearer: [
                    { key: 'token', value: authToken || '{{bearerToken}}', type: 'string' },
                ],
            };
        case 'basic':
            return {
                type: 'basic',
                basic: [
                    { key: 'username', value: '{{username}}', type: 'string' },
                    { key: 'password', value: '{{password}}', type: 'string' },
                ],
            };
        case 'apikey':
            return {
                type: 'apikey',
                apikey: [
                    { key: 'key', value: 'X-API-Key', type: 'string' },
                    { key: 'value', value: authToken || '{{apiKey}}', type: 'string' },
                    { key: 'in', value: 'header', type: 'string' },
                ],
            };
        default:
            return undefined;
    }
}

/**
 * Export NormalizedSpec to Postman Collection.
 */
export function exportPostmanCollection(input: ExportPostmanCollectionInput): ExportPostmanCollectionOutput {
    const {
        spec,
        baseUrl = spec.servers[0] || 'https://api.example.com',
        collectionName = spec.title,
        authType = 'none',
        authToken,
    } = input;

    // Group operations by tag
    const operationsByTag = new Map<string, Operation[]>();

    for (const op of spec.operations) {
        const tag = op.tags[0] || 'General';
        const existing = operationsByTag.get(tag) || [];
        existing.push(op);
        operationsByTag.set(tag, existing);
    }

    // Build folder structure
    const items: PostmanItem[] = [];

    for (const [tag, operations] of operationsByTag) {
        const folderItems = operations.map(op => operationToItem(op, baseUrl));

        items.push({
            name: tag,
            description: `${tag} endpoints`,
            item: folderItems,
        });
    }

    // Build variables
    const variables: PostmanVariable[] = [
        { key: 'baseUrl', value: baseUrl, type: 'string', description: 'API Base URL' },
        { key: 'id', value: '1', type: 'string', description: 'Sample ID' },
    ];

    if (authType === 'bearer') {
        variables.push({ key: 'bearerToken', value: '', type: 'string', description: 'Bearer Token' });
    } else if (authType === 'basic') {
        variables.push({ key: 'username', value: '', type: 'string', description: 'Username' });
        variables.push({ key: 'password', value: '', type: 'string', description: 'Password' });
    } else if (authType === 'apikey') {
        variables.push({ key: 'apiKey', value: '', type: 'string', description: 'API Key' });
    }

    // Build collection
    const collection: PostmanCollection = {
        info: {
            _postman_id: generateId(),
            name: collectionName,
            description: spec.description || `API collection for ${spec.title}`,
            schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
            version: spec.version,
        },
        item: items,
        variable: variables,
        auth: buildAuth(authType, authToken),
    };

    // Calculate item count
    let itemCount = 0;
    const countItems = (items: PostmanItem[]) => {
        for (const item of items) {
            if (item.request) itemCount++;
            if (item.item) countItems(item.item);
        }
    };
    countItems(items);

    return {
        collection,
        json: JSON.stringify(collection, null, 2),
        itemCount,
    };
}

export default exportPostmanCollection;
