import { RunPlan } from '../models/RunPlan';

export interface RunPlanRepository {
  save(plan: RunPlan): Promise<RunPlan>;
  getById(runId: string): Promise<RunPlan | null>;
  update(plan: RunPlan): Promise<RunPlan>;
  listBySpec(specId: string): Promise<RunPlan[]>;
}

export default RunPlanRepository;
