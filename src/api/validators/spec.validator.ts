/**
 * Request validators for Spec API endpoints
 */

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Validate ImportSpec request
 */
export function validateImportSpecRequest(body: any): ValidationResult {
  const errors: string[] = [];

  if (!body || typeof body !== 'object') {
    errors.push('Request body must be an object');
    return { valid: false, errors };
  }

  if (!body.source || typeof body.source !== 'object') {
    errors.push('source is required and must be an object');
    return { valid: false, errors };
  }

  const { source } = body;

  if (!source.type || !['url', 'file', 'git', 'content'].includes(source.type)) {
    errors.push('source.type must be one of: url, file, git, content');
  }

  if (source.type === 'url' && !source.url) {
    errors.push('source.url is required when type is "url"');
  }

  if (source.type === 'file' && !source.path) {
    errors.push('source.path is required when type is "file"');
  }

  if (source.type === 'git') {
    if (!source.repo) {
      errors.push('source.repo is required when type is "git"');
    }
  }

  if (source.type === 'content' && !source.content) {
    errors.push('source.content is required when type is "content"');
  }

  if (source.headers && typeof source.headers !== 'object') {
    errors.push('source.headers must be an object');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate ValidateSpec request
 */
export function validateValidateSpecRequest(body: any): ValidationResult {
  const errors: string[] = [];

  if (!body || typeof body !== 'object') {
    errors.push('Request body must be an object');
    return { valid: false, errors };
  }

  if (!body.specId && !body.content) {
    errors.push('Either specId or content is required');
  }

  if (body.specId && typeof body.specId !== 'string') {
    errors.push('specId must be a string');
  }

  if (body.content && typeof body.content !== 'string') {
    errors.push('content must be a string');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate specId parameter
 */
export function validateSpecId(specId: any): ValidationResult {
  const errors: string[] = [];

  if (!specId || typeof specId !== 'string') {
    errors.push('specId must be a non-empty string');
  }

  if (specId && specId.trim() === '') {
    errors.push('specId cannot be empty');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
