import { Operation } from './Operation';

export interface NormalizedSpec {
  id: string; // internal id (UUID)
  title: string;
  version?: string;
  description?: string;
  servers: string[]; // base URLs
  tags: string[];
  operations: Operation[];
  metadata?: Record<string, any>; // vendor or raw parser metadata
  raw?: any; // optional raw parser output for diagnostics
  createdAt: string; // ISO date
  updatedAt?: string; // ISO date
}

export default NormalizedSpec;
