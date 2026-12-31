export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS' | 'HEAD';

export type ParameterLocation = 'query' | 'path' | 'header' | 'cookie';

export interface Parameter {
  name: string;
  in: ParameterLocation;
  required: boolean;
  description?: string;
  schema?: any; // JSON Schema fragment
  example?: any;
}

export interface RequestBody {
  contentType: string; // e.g. 'application/json'
  schema?: any; // JSON Schema
  example?: any;
}

export interface ResponseSpec {
  statusCode: number;
  description?: string;
  schema?: any;
  example?: any;
}

export interface Operation {
  operationId: string;
  method: HttpMethod;
  path: string; // e.g. '/customers/{id}'
  summary?: string;
  description?: string;
  tags: string[];
  parameters: Parameter[];
  requestBody?: RequestBody | null;
  responses: ResponseSpec[];
  security?: Array<Record<string, string[]>>; // e.g. [{ "oauth2": ["read:customers"] }]
}

export default Operation;
