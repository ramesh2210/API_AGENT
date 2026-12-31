// Environment Types for API responses

export interface EnvironmentConfig {
    id: string;
    specId: string;
    name: string;
    description?: string;
    baseUrl: string;
    authConfig?: AuthConfig;
    defaultHeaders?: Record<string, string>;
    createdAt?: string;
    updatedAt?: string;
}

export interface AuthConfig {
    type: AuthType;
    credentials?: AuthCredentials;
}

export type AuthType = 'none' | 'basic' | 'bearer' | 'apiKey' | 'oauth2';

export interface AuthCredentials {
    username?: string;
    password?: string;
    token?: string;
    headerName?: string;
    headerValue?: string;
    clientId?: string;
    clientSecret?: string;
    tokenUrl?: string;
}

export interface CreateEnvironmentInput {
    specId: string;
    name: string;
    description?: string;
    baseUrl: string;
    authConfig?: AuthConfig;
    defaultHeaders?: Record<string, string>;
}

export interface UpdateEnvironmentInput {
    name?: string;
    description?: string;
    baseUrl?: string;
    authConfig?: AuthConfig;
    defaultHeaders?: Record<string, string>;
}

export interface EnvironmentSummary {
    id: string;
    specId: string;
    name: string;
    baseUrl: string;
    authType: AuthType;
    createdAt?: string;
}
