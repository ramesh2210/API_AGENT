import { TestCaseDefinition } from '../models/TestCaseDefinition';
import { Operation } from '../models/Operation';

export interface TemplateOptions {
  /** When given, templates are tailored to the operation (expected codes, applicability) */
  operation?: Operation;
  /** Include validation (bad payload) tests – default true when no operation is given */
  includeNegativeTests?: boolean;
  /** Include missing-credentials tests – default true when no operation is given */
  includeAuthTests?: boolean;
}

export interface TestTemplateRepository {
  /**
   * Returns a list of test case templates for a given operation. Templates are
   * domain objects suitable for seeding RunPlans.
   * @param operationId - The operation ID to get templates for
   * @param specId - The spec ID to associate with the templates (optional, defaults to 'unknown')
   * @param options - Operation details and which test types to include
   */
  getTemplatesForOperation(
    operationId: string,
    specId?: string,
    options?: TemplateOptions
  ): Promise<TestCaseDefinition[]>;
}

export default TestTemplateRepository;
