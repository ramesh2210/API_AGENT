/**
 * MongoDB implementation of EnvironmentRepository.
 * Stores EnvironmentConfig documents in MongoDB.
 * 
 * Infrastructure layer - implements domain repository interface.
 */
import { Collection, WithId, Document } from 'mongodb';
import { EnvironmentRepository } from '../../../domain/repositories/EnvironmentRepository';
import { EnvironmentConfig, AuthConfig } from '../../../domain/models/EnvironmentConfig';
import mongoDb from './MongoDbConnection';
import logger from '../../logging/Logger';

// Using winston logger from infrastructure/logging/Logger.ts

/** MongoDB document type for environments */
interface EnvironmentDocument extends Document {
    _id: string;
    specId: string;
    name: string;
    baseUrl: string;
    defaultHeaders?: Record<string, string>;
    authConfig?: AuthConfig | null;
    description?: string;
    createdAt: string;
    updatedAt?: string;
    deleted?: boolean;
}

/**
 * MongoDB implementation of EnvironmentRepository.
 */
export class MongoEnvironmentRepository implements EnvironmentRepository {
    private collectionName = 'environments';
    private collection: Collection<EnvironmentDocument> | null = null;

    /**
     * Get the environments collection (lazy initialization).
     */
    private async getCollection(): Promise<Collection<EnvironmentDocument>> {
        if (!this.collection) {
            this.collection = await mongoDb.getCollection<EnvironmentDocument>(this.collectionName);
            await this.ensureIndexes();
        }
        return this.collection;
    }

    /**
     * Create indexes for efficient queries.
     */
    private async ensureIndexes(): Promise<void> {
        if (!this.collection) return;

        try {
            await this.collection.createIndex({ specId: 1 });
            await this.collection.createIndex({ specId: 1, name: 1 }, { unique: true });
            await this.collection.createIndex({ createdAt: -1 });
            logger.debug('Ensured indexes for environments collection');
        } catch (error) {
            logger.warn('Failed to create indexes', { error });
        }
    }

    /**
     * Convert domain model to MongoDB document.
     */
    private toDocument(env: EnvironmentConfig): EnvironmentDocument {
        return {
            _id: env.id,
            specId: env.specId,
            name: env.name,
            baseUrl: env.baseUrl,
            defaultHeaders: env.defaultHeaders,
            authConfig: env.authConfig,
            description: env.description,
            createdAt: env.createdAt,
            updatedAt: env.updatedAt,
            deleted: env.deleted,
        };
    }

    /**
     * Convert MongoDB document to domain model.
     */
    private toDomain(doc: WithId<EnvironmentDocument> | EnvironmentDocument): EnvironmentConfig {
        return {
            id: doc._id as string,
            specId: doc.specId,
            name: doc.name,
            baseUrl: doc.baseUrl,
            defaultHeaders: doc.defaultHeaders,
            authConfig: doc.authConfig,
            description: doc.description,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
            deleted: doc.deleted,
        };
    }

    /**
     * Create a new environment.
     */
    async create(env: EnvironmentConfig): Promise<EnvironmentConfig> {
        const collection = await this.getCollection();
        const document = this.toDocument(env);

        await collection.insertOne(document);
        logger.info('Created environment', { envId: env.id, name: env.name, specId: env.specId });

        return env;
    }

    /**
     * Get environment by ID.
     */
    async getById(id: string): Promise<EnvironmentConfig | null> {
        const collection = await this.getCollection();
        const document = await collection.findOne({ _id: id, deleted: { $ne: true } });

        if (!document) {
            logger.debug('Environment not found', { envId: id });
            return null;
        }

        return this.toDomain(document);
    }

    /**
     * Find environment by spec ID and name.
     */
    async findBySpecAndName(specId: string, name: string): Promise<EnvironmentConfig | null> {
        const collection = await this.getCollection();
        const document = await collection.findOne({
            specId,
            name: { $regex: new RegExp(`^${name}$`, 'i') }, // Case-insensitive
            deleted: { $ne: true },
        });

        if (!document) {
            logger.debug('Environment not found by spec and name', { specId, name });
            return null;
        }

        return this.toDomain(document);
    }

    /**
     * List all environments for a spec.
     */
    async listBySpec(specId: string): Promise<EnvironmentConfig[]> {
        const collection = await this.getCollection();
        const documents = await collection
            .find({ specId, deleted: { $ne: true } })
            .sort({ createdAt: -1 })
            .toArray();

        logger.debug('Listed environments for spec', { specId, count: documents.length });
        return documents.map(doc => this.toDomain(doc));
    }

    /**
     * Update an existing environment.
     */
    async update(env: EnvironmentConfig): Promise<EnvironmentConfig> {
        const collection = await this.getCollection();
        const document = this.toDocument({
            ...env,
            updatedAt: new Date().toISOString(),
        });

        await collection.replaceOne({ _id: document._id }, document);
        logger.info('Updated environment', { envId: env.id, name: env.name });

        return { ...env, updatedAt: document.updatedAt };
    }

    /**
     * Soft delete an environment.
     */
    async delete(id: string): Promise<void> {
        const collection = await this.getCollection();

        await collection.updateOne(
            { _id: id },
            { $set: { deleted: true, updatedAt: new Date().toISOString() } }
        );

        logger.info('Deleted environment (soft)', { envId: id });
    }
}

export default MongoEnvironmentRepository;
