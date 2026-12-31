// Spec Types for API responses

export interface SpecSummary {
    specId: string;
    title: string;
    version: string;
    operationCount: number;
    createdAt?: string;
}

export interface NormalizedSpec {
    id: string;
    title: string;
    version: string;
    description?: string;
    servers?: Array<{ url: string; description?: string }>;
    operations: Operation[];
    tags?: string[];
    createdAt?: string;
    updatedAt?: string;
}

export interface Operation {
    operationId: string;
    method: HttpMethod;
    path: string;
    summary?: string;
    description?: string;
    tags?: string[];
    parameters?: Parameter[];
    requestBody?: RequestBody;
    responses?: Record<string, Response>;
}

export type HttpMethod = 'get' | 'post' | 'put' | 'delete' | 'patch' | 'options' | 'head';

export interface Parameter {
    name: string;
    in: 'path' | 'query' | 'header' | 'cookie';
    required?: boolean;
    schema?: Record<string, unknown>;
    description?: string;
}

export interface RequestBody {
    required?: boolean;
    content?: Record<string, { schema?: Record<string, unknown> }>;
}

export interface Response {
    description?: string;
    content?: Record<string, { schema?: Record<string, unknown> }>;
}

export interface SpecSource {
    type: 'url' | 'file' | 'git' | 'content';
    url?: string;
    path?: string;
    content?: string;
    name?: string; // optional display name (defaults to the spec's info.title)
    fileName?: string;
}

export interface ImportSpecResponse {
    specId: string;
    title: string;
    version: string;
    operationCount: number;
}
