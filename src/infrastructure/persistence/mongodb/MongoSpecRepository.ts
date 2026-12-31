/**
 * MongoDB implementation of SpecRepository.
 * Stores NormalizedSpec documents in MongoDB.
 * 
 * Infrastructure layer - implements domain repository interface.
 */
import { Collection, WithId, Document } from 'mongodb';
import { SpecRepository } from '../../../domain/repositories/SpecRepository';
import { NormalizedSpec } from '../../../domain/models/NormalizedSpec';
import mongoDb from './MongoDbConnection';
import logger from '../../logging/Logger';

// Using winston logger from infrastructure/logging/Logger.ts

/** MongoDB document type for specs */
interface SpecDocument extends Document {
    _id: string; // Use spec.id as _id
    title: string;
    version?: string;
    description?: string;
    servers: string[];
    tags: string[];
    operations: any[];
    metadata?: Record<string, any>;
    raw?: any;
    createdAt: string;
    updatedAt?: string;
}

/**
 * MongoDB implementation of SpecRepository.
 */
export class MongoSpecRepository implements SpecRepository {
    private collectionName = 'specs';
    private collection: Collection<SpecDocument> | null = null;

    /**
     * Get the specs collection (lazy initialization).
     */
    private async getCollection(): Promise<Collection<SpecDocument>> {
        if (!this.collection) {
            this.collection = await mongoDb.getCollection<SpecDocument>(this.collectionName);

            // Ensure indexes exist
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
            await this.collection.createIndex({ title: 1 });
            await this.collection.createIndex({ createdAt: -1 });
            await this.collection.createIndex({ tags: 1 });
            logger.debug('Ensured indexes for specs collection');
        } catch (error) {
            logger.warn('Failed to create indexes', { error });
        }
    }

    /**
     * Convert domain model to MongoDB document.
     */
    private toDocument(spec: NormalizedSpec): SpecDocument {
        return {
            _id: spec.id,
            title: spec.title,
            version: spec.version,
            description: spec.description,
            servers: spec.servers,
            tags: spec.tags,
            operations: spec.operations,
            metadata: spec.metadata,
            raw: spec.raw,
            createdAt: spec.createdAt,
            updatedAt: spec.updatedAt,
        };
    }

    /**
     * Convert MongoDB document to domain model.
     */
    private toDomain(doc: WithId<SpecDocument> | SpecDocument): NormalizedSpec {
        return {
            id: doc._id as string,
            title: doc.title,
            version: doc.version,
            description: doc.description,
            servers: doc.servers,
            tags: doc.tags,
            operations: doc.operations,
            metadata: doc.metadata,
            raw: doc.raw,
            createdAt: doc.createdAt,
            updatedAt: doc.updatedAt,
        };
    }

    /**
     * Save a spec to the database.
     * Creates new or updates existing.
     */
    async save(spec: NormalizedSpec): Promise<NormalizedSpec> {
        const collection = await this.getCollection();
        const document = this.toDocument(spec);

        // Upsert: insert or replace
        await collection.replaceOne(
            { _id: document._id },
            document,
            { upsert: true }
        );

        logger.info('Saved spec', { specId: spec.id, title: spec.title });
        return spec;
    }

    /**
     * Get a spec by ID.
     */
    async getById(id: string): Promise<NormalizedSpec | null> {
        const collection = await this.getCollection();
        const document = await collection.findOne({ _id: id });

        if (!document) {
            logger.debug('Spec not found', { specId: id });
            return null;
        }

        return this.toDomain(document);
    }

    /**
     * List all specs.
     */
    async list(): Promise<NormalizedSpec[]> {
        const collection = await this.getCollection();
        const documents = await collection
            .find({})
            .sort({ createdAt: -1 })
            .toArray();

        logger.debug('Listed specs', { count: documents.length });
        return documents.map(doc => this.toDomain(doc));
    }

    /**
     * Delete a spec by ID.
     */
    async delete(id: string): Promise<void> {
        const collection = await this.getCollection();
        const result = await collection.deleteOne({ _id: id });

        if (result.deletedCount > 0) {
            logger.info('Deleted spec', { specId: id });
        } else {
            logger.debug('Spec not found for deletion', { specId: id });
        }
    }
}

export default MongoSpecRepository;
