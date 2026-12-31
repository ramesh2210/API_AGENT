import { CreateEnvironmentDto, UpdateEnvironmentDto } from '../dto/environment.dto';
import { ValidationError } from '../../core/errors/ValidationError';

/**
 * Validate CreateEnvironmentDto payload
 */
export function validateCreateEnvironment(data: any): asserts data is CreateEnvironmentDto {
  const errors: string[] = [];

  if (!data || typeof data !== 'object') {
    throw new ValidationError('Request body must be an object');
  }

  // specId required
  if (!data.specId || typeof data.specId !== 'string' || data.specId.trim() === '') {
    errors.push('specId is required and must be a non-empty string');
  }

  // name required
  if (!data.name || typeof data.name !== 'string' || data.name.trim() === '') {
    errors.push('name is required and must be a non-empty string');
  }

  // baseUrl required and must be a valid URL
  if (!data.baseUrl || typeof data.baseUrl !== 'string' || data.baseUrl.trim() === '') {
    errors.push('baseUrl is required and must be a non-empty string');
  } else {
    try {
      new URL(data.baseUrl);
    } catch {
      errors.push('baseUrl must be a valid URL');
    }
  }

  // defaultHeaders optional but must be object if present
  if (data.defaultHeaders !== undefined && data.defaultHeaders !== null) {
    if (typeof data.defaultHeaders !== 'object' || Array.isArray(data.defaultHeaders)) {
      errors.push('defaultHeaders must be an object');
    }
  }

  // authConfig optional but must be object with valid type if present
  if (data.authConfig !== undefined && data.authConfig !== null) {
    if (typeof data.authConfig !== 'object' || Array.isArray(data.authConfig)) {
      errors.push('authConfig must be an object');
    } else {
      const validAuthTypes = ['none', 'basic', 'bearer', 'apiKey', 'oauth2'];
      if (!validAuthTypes.includes(data.authConfig.type)) {
        errors.push(`authConfig.type must be one of: ${validAuthTypes.join(', ')}`);
      }
    }
  }

  // description optional but must be string if present
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') {
      errors.push('description must be a string');
    }
  }

  if (errors.length > 0) {
    throw new ValidationError(`Validation failed: ${errors.join(', ')}`);
  }
}

/**
 * Validate UpdateEnvironmentDto payload
 */
export function validateUpdateEnvironment(data: any): asserts data is UpdateEnvironmentDto {
  const errors: string[] = [];

  if (!data || typeof data !== 'object') {
    throw new ValidationError('Request body must be an object');
  }

  // At least one field must be provided
  const hasAnyField = data.name || data.baseUrl || data.defaultHeaders || data.authConfig !== undefined || data.description !== undefined;
  if (!hasAnyField) {
    throw new ValidationError('At least one field must be provided for update');
  }

  // name optional but must be non-empty string if present
  if (data.name !== undefined) {
    if (typeof data.name !== 'string' || data.name.trim() === '') {
      errors.push('name must be a non-empty string');
    }
  }

  // baseUrl optional but must be valid URL if present
  if (data.baseUrl !== undefined) {
    if (typeof data.baseUrl !== 'string' || data.baseUrl.trim() === '') {
      errors.push('baseUrl must be a non-empty string');
    } else {
      try {
        new URL(data.baseUrl);
      } catch {
        errors.push('baseUrl must be a valid URL');
      }
    }
  }

  // defaultHeaders optional but must be object if present
  if (data.defaultHeaders !== undefined && data.defaultHeaders !== null) {
    if (typeof data.defaultHeaders !== 'object' || Array.isArray(data.defaultHeaders)) {
      errors.push('defaultHeaders must be an object');
    }
  }

  // authConfig optional but must be object with valid type if present
  if (data.authConfig !== undefined && data.authConfig !== null) {
    if (typeof data.authConfig !== 'object' || Array.isArray(data.authConfig)) {
      errors.push('authConfig must be an object');
    } else {
      const validAuthTypes = ['none', 'basic', 'bearer', 'apiKey', 'oauth2'];
      if (!validAuthTypes.includes(data.authConfig.type)) {
        errors.push(`authConfig.type must be one of: ${validAuthTypes.join(', ')}`);
      }
    }
  }

  // description optional but must be string if present
  if (data.description !== undefined && data.description !== null) {
    if (typeof data.description !== 'string') {
      errors.push('description must be a string');
    }
  }

  if (errors.length > 0) {
    throw new ValidationError(`Validation failed: ${errors.join(', ')}`);
  }
}
