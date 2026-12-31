export type AuthType = 'none' | 'basic' | 'bearer' | 'apiKey' | 'oauth2';

export interface AuthConfig {
  type: AuthType;
  // credentials is intentionally generic to avoid coupling to any provider
  credentials?: Record<string, any>;
}

export interface EnvironmentConfig {
  id: string; // UUID
  specId: string; // linked NormalizedSpec id
  name: string; // e.g., 'qa', 'dev', 'prod'
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
  authConfig?: AuthConfig | null;
  description?: string;
  createdAt: string; // ISO date
  updatedAt?: string; // ISO date
  deleted?: boolean; // logical delete flag
}

export default EnvironmentConfig;
