import { RunPlan } from '../../domain/models/RunPlan';
import RunPlanRepository from '../../domain/repositories/RunPlanRepository';

export class InMemoryRunPlanRepository implements RunPlanRepository {
  private store: Map<string, RunPlan> = new Map();

  async save(plan: RunPlan): Promise<RunPlan> {
    const now = new Date().toISOString();
    const toSave = { ...plan, createdAt: plan.createdAt || now };
    this.store.set(toSave.runId, toSave);
    return toSave;
  }

  async getById(runId: string): Promise<RunPlan | null> {
    return this.store.get(runId) || null;
  }

  async update(plan: RunPlan): Promise<RunPlan> {
    const existing = this.store.get(plan.runId);
    if (!existing) throw new Error('RunPlan not found');
    const toSave = { ...existing, ...plan };
    this.store.set(plan.runId, toSave);
    return toSave;
  }

  async listBySpec(specId: string): Promise<RunPlan[]> {
    return Array.from(this.store.values()).filter(p => p.specId === specId);
  }
}

export default InMemoryRunPlanRepository;
