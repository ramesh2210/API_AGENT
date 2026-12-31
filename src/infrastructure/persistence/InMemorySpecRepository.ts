import { NormalizedSpec } from '../../domain/models/NormalizedSpec';
import SpecRepository from '../../domain/repositories/SpecRepository';

export class InMemorySpecRepository implements SpecRepository {
  private store: Map<string, NormalizedSpec> = new Map();

  async save(spec: NormalizedSpec): Promise<NormalizedSpec> {
    const now = new Date().toISOString();
    const toSave = { ...spec, updatedAt: now };
    this.store.set(toSave.id, toSave);
    return toSave;
  }

  async getById(id: string): Promise<NormalizedSpec | null> {
    return this.store.get(id) || null;
  }

  async list(): Promise<NormalizedSpec[]> {
    return Array.from(this.store.values());
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }
}

// Also export a shared in-memory instance for simple wiring (useful for dev/tests)
export const inMemorySpecRepository = new InMemorySpecRepository();

export default InMemorySpecRepository;
