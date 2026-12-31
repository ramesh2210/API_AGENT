import { inMemorySpecRepository } from './InMemorySpecRepository';
import { InMemoryEnvironmentRepository } from './InMemoryEnvironmentRepository';
import { InMemoryRunPlanRepository } from './InMemoryRunPlanRepository';
import { inMemoryRunReportRepository } from './InMemoryRunReportRepository';

// Shared instances for simple in-memory wiring
export const specRepository = inMemorySpecRepository;
export const environmentRepository = new InMemoryEnvironmentRepository();
export const runPlanRepository = new InMemoryRunPlanRepository();
export const runReportRepository = inMemoryRunReportRepository;

export default {
  specRepository,
  environmentRepository,
  runPlanRepository,
  runReportRepository,
};
