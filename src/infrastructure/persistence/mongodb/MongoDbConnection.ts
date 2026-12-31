/**
 * MongoDB connection manager.
 * Provides singleton connection to MongoDB.
 * 
 * Infrastructure layer - no business logic.
 */
import { MongoClient, Db, Collection, Document } from 'mongodb';
import { loadMongoDbConfig, MongoDbConfig } from '../../../core/mongodb.config';
import logger from '../../logging/Logger';

// Using winston logger from infrastructure/logging/Logger.ts

/**
 * MongoDB connection singleton.
 * Manages connection lifecycle and provides collection access.
 */
class MongoDbConnection {
    private client: MongoClient | null = null;
    private db: Db | null = null;
    private config: MongoDbConfig;
    private isConnecting = false;
    private connectionPromise: Promise<Db> | null = null;

    constructor() {
        this.config = loadMongoDbConfig();
    }

    /**
     * Connect to MongoDB.
     * Returns existing connection if already connected.
     */
    async connect(): Promise<Db> {
        // Return existing connection
        if (this.db && this.client) {
            return this.db;
        }

        // Wait for in-progress connection
        if (this.isConnecting && this.connectionPromise) {
            return this.connectionPromise;
        }

        // Start new connection
        this.isConnecting = true;
        this.connectionPromise = this.createConnection();

        try {
            this.db = await this.connectionPromise;
            return this.db;
        } finally {
            this.isConnecting = false;
            this.connectionPromise = null;
        }
    }

    /**
     * Create new MongoDB connection.
     */
    private async createConnection(): Promise<Db> {
        logger.info('Connecting to MongoDB...', { uri: this.maskUri(this.config.uri) });

        this.client = new MongoClient(this.config.uri, {
            connectTimeoutMS: this.config.connectTimeoutMs,
            serverSelectionTimeoutMS: this.config.serverSelectionTimeoutMs,
            maxPoolSize: this.config.poolSize,
            retryWrites: this.config.retryWrites,
        });

        await this.client.connect();

        // Verify connection with ping
        const db = this.client.db(this.config.databaseName);
        await db.command({ ping: 1 });

        logger.info('Connected to MongoDB', {
            database: this.config.databaseName,
            poolSize: this.config.poolSize,
        });

        return db;
    }

    /**
     * Get a collection from the database.
     * @param collectionName Name of the collection
     */
    async getCollection<T extends Document>(collectionName: string): Promise<Collection<T>> {
        const db = await this.connect();
        return db.collection<T>(collectionName);
    }

    /**
     * Disconnect from MongoDB.
     */
    async disconnect(): Promise<void> {
        if (this.client) {
            logger.info('Disconnecting from MongoDB...');
            await this.client.close();
            this.client = null;
            this.db = null;
            logger.info('Disconnected from MongoDB');
        }
    }

    /**
     * Check if connected to MongoDB.
     */
    isConnected(): boolean {
        return this.client !== null && this.db !== null;
    }

    /**
     * Get database instance (null if not connected).
     */
    getDb(): Db | null {
        return this.db;
    }

    /**
     * Mask sensitive parts of URI for logging.
     */
    private maskUri(uri: string): string {
        try {
            const url = new URL(uri);
            if (url.password) {
                url.password = '****';
            }
            return url.toString();
        } catch {
            return uri.replace(/\/\/[^:]+:[^@]+@/, '//****:****@');
        }
    }
}

// Singleton instance
export const mongoDb = new MongoDbConnection();

export default mongoDb;
