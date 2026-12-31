export type PayloadStrategy = 'example' | 'schema' | 'llm' | 'template';

export type TestType = 'happy' | 'negative' | 'auth' | 'boundary' | 'custom';

export interface Assertion {
  type: 'status' | 'jsonPath' | 'header' | 'bodyContains';
  path?: string; // for jsonPath/header
  expected: any;
}

export interface TestCaseDefinition {
  id: string; // UUID
  specId: string;
  operationId: string; // corresponds to Operation.operationId
  name: string;
  description?: string;
  type: TestType;
  expectedStatusCodes: number[];
  payloadStrategy: PayloadStrategy;
  payload?: any; // optional concrete payload
  assertions?: Assertion[];
  createdAt: string;
  updatedAt?: string;
}

export default TestCaseDefinition;
