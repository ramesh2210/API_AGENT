import { EnvironmentConfig } from '../models/EnvironmentConfig';

export interface EnvironmentRepository {
  create(env: EnvironmentConfig): Promise<EnvironmentConfig>;
  getById(id: string): Promise<EnvironmentConfig | null>;
  findBySpecAndName(specId: string, name: string): Promise<EnvironmentConfig | null>;
  listBySpec(specId: string): Promise<EnvironmentConfig[]>;
  update(env: EnvironmentConfig): Promise<EnvironmentConfig>;
  delete(id: string): Promise<void>;
}

export default EnvironmentRepository;
