/**
 * PayloadTemplate represents a named template or example payload for an operation.
 * It is intentionally generic (schema and example left as `any`) so parsers
 * and LLM-based builders can populate rich structures.
 */

export interface PayloadTemplate {
  id: string; // UUID
  specId: string;
  operationId: string;
  name: string; // e.g., 'default', 'missingRequired', 'boundary'
  description?: string;
  contentType?: string; // e.g. 'application/json'
  schema?: any; // optional JSON Schema fragment
  example?: any; // concrete example
  createdAt: string;
  updatedAt?: string;
}

export default PayloadTemplate;
