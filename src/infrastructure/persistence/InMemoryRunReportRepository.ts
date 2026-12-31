import { RunReport } from '../../domain/models/RunReport';
import { RunReportRepository } from '../../domain/repositories/RunReportRepository';

export class InMemoryRunReportRepository implements RunReportRepository {
  private reports: Map<string, RunReport> = new Map();

  async save(report: RunReport): Promise<RunReport> {
    this.reports.set(report.runId, report);
    return report;
  }

  async getByRunId(runId: string): Promise<RunReport | null> {
    return this.reports.get(runId) || null;
  }

  async update(report: RunReport): Promise<RunReport> {
    this.reports.set(report.runId, report);
    return report;
  }

  async listBySpec(specId: string): Promise<RunReport[]> {
    return Array.from(this.reports.values()).filter((r) => r.specId === specId);
  }

  async list(): Promise<RunReport[]> {
    return Array.from(this.reports.values());
  }
}

export const inMemoryRunReportRepository = new InMemoryRunReportRepository();
export default InMemoryRunReportRepository;
