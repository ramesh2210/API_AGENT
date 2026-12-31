/**
 * MongoDB implementation of RunPlanRepository.
 * Stores RunPlan documents in MongoDB.
 * 
 * Infrastructure layer - implements domain repository interface.
 */
import { Collection, WithId, Document } from 'mongodb';
import { RunPlanRepository } from '../../../domain/repositories/RunPlanRepository';
import { RunPlan } from '../../../domain/models/RunPlan';
import mongoDb from './MongoDbConnection';
import logger from '../../logging/Logger';

// Using winston logger from infrastructure/logging/Logger.ts

/** MongoDB document type for run plans */
interface RunPlanDocument extends Document {
    _id: string; // Use runId as _id
    specId: string;
    envName: string;
    tests: any[];
    createdAt: string;
    createdBy?: string;
    status?: 'planned' | 'running' | 'completed' | 'failed';
}

/**
 * MongoDB implementation of RunPlanRepository.
 */
export class MongoRunPlanRepository implements RunPlanRepository {
    private collectionName = 'run_plans';
    private collection: Collection<RunPlanDocument> | null = null;

    private async getCollection(): Promise<Collection<RunPlanDocument>> {
        if (!this.collection) {
            this.collection = await mongoDb.getCollection<RunPlanDocument>(this.collectionName);
            await this.ensureIndexes();
        }
        return this.collection;
    }

    private async ensureIndexes(): Promise<void> {
        if (!this.collection) return;
        try {
            await this.collection.createIndex({ specId: 1 });
            await this.collection.createIndex({ createdAt: -1 });
            await this.collection.createIndex({ status: 1 });
            logger.debug('Ensured indexes for run_plans collection');
        } catch (error) {
            logger.warn('Failed to create indexes', { error });
        }
    }

    private toDocument(plan: RunPlan): RunPlanDocument {
        return {
            _id: plan.runId,
            specId: plan.specId,
            envName: plan.envName,
            tests: plan.tests,
            createdAt: plan.createdAt,
            createdBy: plan.createdBy,
            status: plan.status,
        };
    }

    private toDomain(doc: WithId<RunPlanDocument> | RunPlanDocument): RunPlan {
        return {
            runId: doc._id as string,
            specId: doc.specId,
            envName: doc.envName,
            tests: doc.tests,
            createdAt: doc.createdAt,
            createdBy: doc.createdBy,
            status: doc.status,
        };
    }

    async save(plan: RunPlan): Promise<RunPlan> {
        const collection = await this.getCollection();
        const document = this.toDocument(plan);

        await collection.replaceOne({ _id: document._id }, document, { upsert: true });
        logger.info('Saved run plan', { runId: plan.runId, specId: plan.specId });

        return plan;
    }

    async getById(runId: string): Promise<RunPlan | null> {
        const collection = await this.getCollection();
        const document = await collection.findOne({ _id: runId });

        if (!document) {
            logger.debug('Run plan not found', { runId });
            return null;
        }

        return this.toDomain(document);
    }

    async update(plan: RunPlan): Promise<RunPlan> {
        const collection = await this.getCollection();
        const document = this.toDocument(plan);

        await collection.replaceOne({ _id: document._id }, document);
        logger.info('Updated run plan', { runId: plan.runId, status: plan.status });

        return plan;
    }

    async listBySpec(specId: string): Promise<RunPlan[]> {
        const collection = await this.getCollection();
        const documents = await collection
            .find({ specId })
            .sort({ createdAt: -1 })
            .toArray();

        logger.debug('Listed run plans for spec', { specId, count: documents.length });
        return documents.map(doc => this.toDomain(doc));
    }
}

export default MongoRunPlanRepository;
