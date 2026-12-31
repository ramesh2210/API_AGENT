import { TestCaseDefinition } from './TestCaseDefinition';

export interface RunPlan {
  runId: string; // UUID
  specId: string;
  envName: string;
  tests: TestCaseDefinition[];
  createdAt: string; // ISO
  createdBy?: string; // optional actor
  status?: 'planned' | 'running' | 'completed' | 'failed';
}

export default RunPlan;
