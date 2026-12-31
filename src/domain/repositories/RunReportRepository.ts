import { RunReport } from '../models/RunReport';

export interface RunReportRepository {
  save(report: RunReport): Promise<RunReport>;
  getByRunId(runId: string): Promise<RunReport | null>;
  update(report: RunReport): Promise<RunReport>;
  listBySpec(specId: string): Promise<RunReport[]>;
  list(): Promise<RunReport[]>;
}

export default RunReportRepository;
