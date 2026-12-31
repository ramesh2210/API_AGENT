/**
 * MongoDB implementation of RunReportRepository.
 * Stores RunReport documents in MongoDB.
 * 
 * Infrastructure layer - implements domain repository interface.
 */
import { Collection, WithId, Document } from 'mongodb';
import { RunReportRepository } from '../../../domain/repositories/RunReportRepository';
import { RunReport, TestResult, AggregatedStatus } from '../../../domain/models/RunReport';
import mongoDb from './MongoDbConnection';
import logger from '../../logging/Logger';

// Using winston logger from infrastructure/logging/Logger.ts

/** MongoDB document type for run reports */
interface RunReportDocument extends Document {
    _id: string; // Use runId as _id
    specId: string;
    envName: string;
    total: number;
    passed: number;
    failed: number;
    errors: number;
    results: TestResult[];
    startedAt?: string;
    finishedAt?: string;
    aggregates?: AggregatedStatus;
}

/**
 * MongoDB implementation of RunReportRepository.
 */
export class MongoRunReportRepository implements RunReportRepository {
    private collectionName = 'run_reports';
    private collection: Collection<RunReportDocument> | null = null;

    private async getCollection(): Promise<Collection<RunReportDocument>> {
        if (!this.collection) {
            this.collection = await mongoDb.getCollection<RunReportDocument>(this.collectionName);
            await this.ensureIndexes();
        }
        return this.collection;
    }

    private async ensureIndexes(): Promise<void> {
        if (!this.collection) return;
        try {
            await this.collection.createIndex({ specId: 1 });
            await this.collection.createIndex({ startedAt: -1 });
            await this.collection.createIndex({ 'results.passed': 1 });
            logger.debug('Ensured indexes for run_reports collection');
        } catch (error) {
            logger.warn('Failed to create indexes', { error });
        }
    }

    private toDocument(report: RunReport): RunReportDocument {
        return {
            _id: report.runId,
            specId: report.specId,
            envName: report.envName,
            total: report.total,
            passed: report.passed,
            failed: report.failed,
            errors: report.errors,
            results: report.results,
            startedAt: report.startedAt,
            finishedAt: report.finishedAt,
            aggregates: report.aggregates,
        };
    }

    private toDomain(doc: WithId<RunReportDocument> | RunReportDocument): RunReport {
        return {
            runId: doc._id as string,
            specId: doc.specId,
            envName: doc.envName,
            total: doc.total,
            passed: doc.passed,
            failed: doc.failed,
            errors: doc.errors,
            results: doc.results,
            startedAt: doc.startedAt,
            finishedAt: doc.finishedAt,
            aggregates: doc.aggregates,
        };
    }

    async save(report: RunReport): Promise<RunReport> {
        const collection = await this.getCollection();
        const document = this.toDocument(report);

        await collection.replaceOne({ _id: document._id }, document, { upsert: true });
        logger.info('Saved run report', { runId: report.runId, total: report.total, passed: report.passed });

        return report;
    }

    async getByRunId(runId: string): Promise<RunReport | null> {
        const collection = await this.getCollection();
        const document = await collection.findOne({ _id: runId });

        if (!document) {
            logger.debug('Run report not found', { runId });
            return null;
        }

        return this.toDomain(document);
    }

    async update(report: RunReport): Promise<RunReport> {
        const collection = await this.getCollection();
        const document = this.toDocument(report);

        await collection.replaceOne({ _id: document._id }, document);
        logger.info('Updated run report', { runId: report.runId });

        return report;
    }

    async listBySpec(specId: string): Promise<RunReport[]> {
        const collection = await this.getCollection();
        const documents = await collection
            .find({ specId })
            .sort({ startedAt: -1 })
            .toArray();

        logger.debug('Listed run reports for spec', { specId, count: documents.length });
        return documents.map(doc => this.toDomain(doc));
    }

    async list(): Promise<RunReport[]> {
        const collection = await this.getCollection();
        const documents = await collection
            .find({})
            .sort({ startedAt: -1 })
            .toArray();

        logger.debug('Listed all run reports', { count: documents.length });
        return documents.map(doc => this.toDomain(doc));
    }
}

export default MongoRunReportRepository;
