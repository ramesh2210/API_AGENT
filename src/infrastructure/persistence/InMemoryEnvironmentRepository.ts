import { EnvironmentConfig } from '../../domain/models/EnvironmentConfig';
import EnvironmentRepository from '../../domain/repositories/EnvironmentRepository';

export class InMemoryEnvironmentRepository implements EnvironmentRepository {
  private store: Map<string, EnvironmentConfig> = new Map();

  async create(env: EnvironmentConfig): Promise<EnvironmentConfig> {
    const now = new Date().toISOString();
    const toSave = { ...env, createdAt: now, updatedAt: now, deleted: false };
    this.store.set(toSave.id, toSave);
    return toSave;
  }

  async getById(id: string): Promise<EnvironmentConfig | null> {
    const env = this.store.get(id) || null;
    if (env && env.deleted) return null;
    return env;
  }

  async findBySpecAndName(specId: string, name: string): Promise<EnvironmentConfig | null> {
    const envs = Array.from(this.store.values()).filter(
      e => !e.deleted && e.specId === specId && e.name === name
    );
    return envs.length > 0 ? envs[0] : null;
  }

  async listBySpec(specId: string): Promise<EnvironmentConfig[]> {
    return Array.from(this.store.values()).filter(e => !e.deleted && e.specId === specId);
  }

  async update(env: EnvironmentConfig): Promise<EnvironmentConfig> {
    const existing = this.store.get(env.id);
    if (!existing) throw new Error('Environment not found');
    const now = new Date().toISOString();
    const toSave = { ...existing, ...env, updatedAt: now };
    this.store.set(env.id, toSave);
    return toSave;
  }

  async delete(id: string): Promise<void> {
    const existing = this.store.get(id);
    if (!existing) return;
    existing.deleted = true;
    existing.updatedAt = new Date().toISOString();
    this.store.set(id, existing);
  }
}

export default InMemoryEnvironmentRepository;
