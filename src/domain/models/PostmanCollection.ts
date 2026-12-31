/**
 * Postman Collection Types.
 * Types for Postman Collection v2.1 format.
 * 
 * Domain layer - export types.
 */

/**
 * Postman Collection v2.1 format.
 */
export interface PostmanCollection {
    info: {
        _postman_id: string;
        name: string;
        description?: string;
        schema: string;
        version?: string;
    };
    item: PostmanItem[];
    variable?: PostmanVariable[];
    auth?: PostmanAuth;
}

/**
 * Postman folder or request item.
 */
export interface PostmanItem {
    name: string;
    description?: string;
    item?: PostmanItem[];  // For folders
    request?: PostmanRequest;  // For requests
    response?: PostmanResponse[];
}

/**
 * Postman request definition.
 */
export interface PostmanRequest {
    method: string;
    header: PostmanHeader[];
    url: PostmanUrl;
    body?: PostmanBody;
    auth?: PostmanAuth;
    description?: string;
}

/**
 * Postman URL structure.
 */
export interface PostmanUrl {
    raw: string;
    protocol?: string;
    host?: string[];
    port?: string;
    path?: string[];
    query?: PostmanQueryParam[];
    variable?: PostmanPathVariable[];
}

/**
 * Postman header.
 */
export interface PostmanHeader {
    key: string;
    value: string;
    type?: string;
    disabled?: boolean;
    description?: string;
}

/**
 * Postman query parameter.
 */
export interface PostmanQueryParam {
    key: string;
    value: string;
    disabled?: boolean;
    description?: string;
}

/**
 * Postman path variable.
 */
export interface PostmanPathVariable {
    key: string;
    value: string;
    description?: string;
}

/**
 * Postman request body.
 */
export interface PostmanBody {
    mode: 'raw' | 'urlencoded' | 'formdata' | 'file' | 'graphql';
    raw?: string;
    options?: {
        raw?: {
            language: string;
        };
    };
    urlencoded?: Array<{ key: string; value: string; }>;
    formdata?: Array<{ key: string; value: string; type: string; }>;
    graphql?: {
        query: string;
        variables?: string;
    };
}

/**
 * Postman auth configuration.
 */
export interface PostmanAuth {
    type: 'noauth' | 'basic' | 'bearer' | 'apikey' | 'oauth2';
    basic?: Array<{ key: string; value: string; type: string; }>;
    bearer?: Array<{ key: string; value: string; type: string; }>;
    apikey?: Array<{ key: string; value: string; type: string; }>;
}

/**
 * Postman variable.
 */
export interface PostmanVariable {
    key: string;
    value: string;
    type?: string;
    description?: string;
}

/**
 * Postman response (example).
 */
export interface PostmanResponse {
    name: string;
    status: string;
    code: number;
    body?: string;
    header?: PostmanHeader[];
}

export default PostmanCollection;
