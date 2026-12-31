import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import SpecRepository from '../../domain/repositories/SpecRepository';
import SwaggerParserAdapter from '../../infrastructure/swagger/SwaggerParserAdapter';
import logger from '../../infrastructure/logging/Logger';

export interface ValidationIssue {
  severity: 'error' | 'warning';
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

/**
 * ValidateSpecUseCase
 * 
 * Validates a Swagger/OpenAPI spec structure.
 * Can validate either:
 * - An already imported spec (by specId)
 * - Raw spec content (string)
 */
export class ValidateSpecUseCase {
  constructor(private readonly specRepository: SpecRepository) {}

  /**
   * Validate by specId (retrieve from repository)
   */
  async executeById(specId: string): Promise<ValidationResult> {
    logger.info('Validating spec by ID', { specId });

    const spec = await this.specRepository.getById(specId);
    if (!spec) {
      return {
        valid: false,
        issues: [
          {
            severity: 'error',
            path: 'specId',
            message: `Spec with id '${specId}' not found`,
          },
        ],
      };
    }

    return this.validateNormalizedSpec(spec);
  }

  /**
   * Validate raw spec content (parse first, then validate)
   */
  async executeByContent(content: string): Promise<ValidationResult> {
    logger.info('Validating spec by content');

    let parsedSpec: any;
    try {
      parsedSpec = await SwaggerParserAdapter.parse(content);
    } catch (err: any) {
      return {
        valid: false,
        issues: [
          {
            severity: 'error',
            path: 'content',
            message: `Parse error: ${err.message}`,
          },
        ],
      };
    }

    return this.validateParsedSpec(parsedSpec);
  }

  /**
   * Validate a normalized spec from the repository
   */
  private validateNormalizedSpec(spec: NormalizedSpec): ValidationResult {
    const issues: ValidationIssue[] = [];

    // Check required fields
    if (!spec.title || spec.title.trim() === '') {
      issues.push({
        severity: 'error',
        path: 'info.title',
        message: 'Title is required',
      });
    }

    if (!spec.version || spec.version.trim() === '') {
      issues.push({
        severity: 'warning',
        path: 'info.version',
        message: 'Version is missing or empty',
      });
    }

    // Check operations
    if (!spec.operations || spec.operations.length === 0) {
      issues.push({
        severity: 'warning',
        path: 'paths',
        message: 'No operations found in spec',
      });
    }

    // Validate each operation
    spec.operations.forEach((op, idx) => {
      if (!op.operationId || op.operationId.trim() === '') {
        issues.push({
          severity: 'warning',
          path: `operations[${idx}].operationId`,
          message: `Operation ${op.method} ${op.path} is missing operationId`,
        });
      }

      if (!op.method || !['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'HEAD'].includes(op.method)) {
        issues.push({
          severity: 'error',
          path: `operations[${idx}].method`,
          message: `Invalid HTTP method: ${op.method}`,
        });
      }

      if (!op.path || !op.path.startsWith('/')) {
        issues.push({
          severity: 'error',
          path: `operations[${idx}].path`,
          message: `Path must start with /: ${op.path}`,
        });
      }
    });

    return {
      valid: issues.filter((i) => i.severity === 'error').length === 0,
      issues,
    };
  }

  /**
   * Validate a parsed spec (raw object before normalization)
   */
  private validateParsedSpec(spec: any): ValidationResult {
    const issues: ValidationIssue[] = [];

    // Check if it's OpenAPI or Swagger
    const isOAS3 = !!spec.openapi;
    const isSwagger2 = !!spec.swagger;

    if (!isOAS3 && !isSwagger2) {
      issues.push({
        severity: 'error',
        path: 'root',
        message: 'Not a valid OpenAPI/Swagger spec (missing "openapi" or "swagger" field)',
      });
      return { valid: false, issues };
    }

    // Check info
    if (!spec.info) {
      issues.push({
        severity: 'error',
        path: 'info',
        message: 'Missing "info" object',
      });
    } else {
      if (!spec.info.title) {
        issues.push({
          severity: 'error',
          path: 'info.title',
          message: 'Missing "info.title"',
        });
      }
      if (!spec.info.version) {
        issues.push({
          severity: 'warning',
          path: 'info.version',
          message: 'Missing "info.version"',
        });
      }
    }

    // Check paths
    if (!spec.paths || typeof spec.paths !== 'object') {
      issues.push({
        severity: 'warning',
        path: 'paths',
        message: 'No paths defined',
      });
    }

    return {
      valid: issues.filter((i) => i.severity === 'error').length === 0,
      issues,
    };
  }
}

export default ValidateSpecUseCase;
