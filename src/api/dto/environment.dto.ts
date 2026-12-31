import { AuthConfig } from '../../domain/models/EnvironmentConfig';

/**
 * DTO for creating a new environment
 */
export interface CreateEnvironmentDto {
  specId: string;
  name: string; // e.g., 'dev', 'qa', 'stage', 'prod'
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
  authConfig?: AuthConfig | null;
  description?: string;
}

/**
 * DTO for updating an existing environment
 */
export interface UpdateEnvironmentDto {
  name?: string;
  baseUrl?: string;
  defaultHeaders?: Record<string, string>;
  authConfig?: AuthConfig | null;
  description?: string;
}

/**
 * DTO for environment response (metadata)
 */
export interface EnvironmentResponseDto {
  id: string;
  specId: string;
  name: string;
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
  authConfig?: AuthConfig | null;
  description?: string;
  createdAt: string;
  updatedAt?: string;
}

/**
 * DTO for listing environments
 */
export interface EnvironmentListItemDto {
  id: string;
  specId: string;
  name: string;
  baseUrl: string;
  description?: string;
  authConfig?: AuthConfig | null;
  createdAt: string;
  updatedAt?: string;
}
